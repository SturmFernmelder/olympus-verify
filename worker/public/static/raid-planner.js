// The shared event list supplies the calendar. Private charter occurrences keep their own audience.
import {raidArt357} from "./raid-art357.js";
import {density357,instancePicker357,raidSkin357,roleBars357} from "./raid-ui357.js";
const serverDate394 = new Intl.DateTimeFormat("en-US",{timeZone:"America/Chicago",weekday:"short",month:"short",day:"numeric",year:"numeric",hour:"numeric",minute:"2-digit",timeZoneName:"short"});
const forever = "1578862258392408185";
const signups = "https://discord.com/channels/" + forever + "/1578862259348832438";
const announcements = "https://discord.com/channels/" + forever + "/1578863624179548270";
const raidHelper = "https://raid-helper.xyz/calendar/" + forever;
const key = date => [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
const monthStart = (date, offset = 0) => new Date(date.getFullYear(), date.getMonth() + offset, 1);
const monthName = date => date.toLocaleDateString(undefined, { month: "long", year: "numeric" });
const dayName = date => date.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });

export function plannerSections(container, options) {
  const { h, live } = options;
  function section(title, loader) {
    const content = h("div", { class: "stack" }), status = h("p", { role: "status" });
    const details = h("details", { class: "frame planner-tools" }, h("summary", { text: title }), status, content);
    let state = "idle";
    async function open() {
      if (!details.open || !live() || state !== "idle") return;
      state = "loading";
      status.textContent = "Opening tools…";
      try {
        const mount = await loader();
        const current = () => live() && content.isConnected;
        if (!current()) return;
        await mount(content, { ...options, live: current });
        if (current()) { state = "ready"; status.textContent = ""; }
      } catch {
        if (!live()) return;
        state = "idle";
        content.replaceChildren();
        status.replaceChildren("The tools could not open. ", h("button", { class: "btn small", type: "button", text: "Try again", onclick: open }));
      }
    }
    details.addEventListener("toggle", open);
    container.appendChild(details);
  }
  const planning = h("div");
  container.appendChild(planning);
  async function loadGuildPanel() {
    try {
      const { mountGuildPlanning340 } = await import("/static/raid-planning340.js");
      if (live() && planning.isConnected) {
        planning.replaceChildren();
        mountGuildPlanning340(planning, options);
      }
    } catch {
      if (live()) planning.replaceChildren(h("button", { class: "btn small", type: "button", text: "Retry guild planning tools", onclick: loadGuildPanel }));
    }
  }
  loadGuildPanel();
  if (!options.eventId) section("Raid composition builder",
    async () => (await import("/static/raid-composition394.js")).mountRaidComposition394);
  if (!options.eventId || options.canManage) section(options.eventId ? "Roster and attendance downloads" : "Availability and raid preparation",
    async () => (await import("/static/raid-planner-tools340.js")).mountRaidPlannerTools340);
}

// Search is scoped to a fully read month. Never send a partial name or persist member search terms.
const fold = value => String(value || "").normalize("NFKD").replace(/\p{M}/gu,"").toLowerCase()
  .replace(/\b([a-z])\/(\d+)\b/g,"$1$2")
  .replace(/\b(\d+)[ -]?(?:man|players?|p)\b/g,"$1p")
  .replace(/\b(\d{1,2})(?::00)?\s*(am|pm)\b/g,"$1$2")
  .replace(/[^\p{L}\p{N}]+/gu," ").trim();
const timeText = d => d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
const shortDate = d => d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
const roles = { tank: "Tank", healer: "Healer", damage: "Damage" };
const left = e => e.capacity === null ? Infinity : e.scheduleOnly ? e.openPlaces : Math.max(0, e.capacity - (e.openInterest ? e.counts.accepted || 0 : e.counts.yes));
const remaining = (e, role) => e.counts?.confirmedByRole ? Math.max(0, (e.roleTargets?.[role] || 0) - e.counts.confirmedByRole[role]) : 0;
const isOpen = (e, at) => e.status === "scheduled" && Date.parse(e.signupClosesAt) > at && Date.parse(e.startsAt) > at;
function prepare(e) {
  const start = new Date(e.startsAt), end = e.scheduleOnly ? new Date(e.endsAt) : new Date(+start + e.durationMin * 60000);
  const art=raidArt357(e.title);
  const words = [e.title,art.key,art.label,e.organizer?.displayName,...(e.scheduleOnly?[]:[e.raidMeta?.leader,e.raidMeta?.creator,e.raidMeta?.channel,e.raidMeta?.source]),
    dayName(start), shortDate(start), key(start), start.getDate(),
    timeText(start), start.toLocaleTimeString("en-US",{hour:"numeric",minute:"2-digit"}),
    e.capacity ? e.capacity + " player " + e.capacity : "unlimited",
    ...Object.keys(roles).filter(r => remaining(e,r)).map(r => r === "damage" ? "damage dps" : r)];
  return { e, start, end, art, words: fold(words.join(" ")).split(" ") };
}

// Keep the local date, RSVP counts and the officer's decision together, even on a phone.
function raidRow(h, item, at, discordEventLink) {
  const {e, start, end} = item, c = e.counts, stopped = e.status === "cancelled", open = isOpen(e, at);
  const replies = c?.currentReplies ?? c;
  const phase = stopped ? "Cancelled" : end <= at ? "Ended" : start <= at ? "In progress" : !open ? "Signups closed"
    : e.openInterest ? "Signups open" : left(e) === Infinity ? "Open signup" : left(e) ? left(e) + (left(e) === 1 ? " signup left" : " signups left") : "Signups full";
  const place = e.mine?.decision, own = e.mine && ({yes:"Yes", tentative:"Tentative", no:"No"})[e.mine.status];
  const previous=e.mine?.changedSinceRsvp;
  const checkSeat=place==="accepted"&&own==="Tentative"&&!stopped&&!previous&&start>at;
  const decision=own==="No"||previous||stopped?"":place ?
    ({bench:"Waitlisted",accepted:checkSeat?"Check seat status":own==="Tentative"?"Accepted tentative":"Confirmed",declined:"Declined"})[place]:"Awaiting decision";
  const link = "#/community/calendar/" + encodeURIComponent(e.id);
  const needs = !stopped && start>at ? Object.keys(roles).filter(r => remaining(e,r)) : [];
  const when = timeText(start) + " – " + timeText(end) + (key(end) === key(start) ? "" : " · " + shortDate(end));
  const card=h("article", {class:"rp-event" + (stopped || end <= at ? " rp-history" : "")},
    h("div", {class:"rp-date","aria-hidden":"true"},
      h("small",{text:start.toLocaleDateString(undefined,{weekday:"short"})}),
      h("b",{text:String(start.getDate())}), h("small",{text:start.toLocaleDateString(undefined,{month:"short"})})),
    h("div",{class:"rp-content"},
      h("div",{class:"rp-meta"}, h("time",{datetime:e.startsAt},h("span",{class:"sr",text:dayName(start)+" "}),when),
        h("small",{text:"Server · "+serverDate394.format(start)}),
        h("span",{class:"rp-phase"+(open && (e.openInterest || left(e)) ? " rp-open" : ""),text:phase})),
      h("h3",null,e.scheduleOnly ? e.title : h("a",{href:link,text:e.title})),
      h("div",{class:"rp-host",text:(e.scheduleOnly ? "" : (e.raidMeta?.leader ? "Leader · "+e.raidMeta.leader : "Created by "+e.organizer.displayName) + " · ") +
        (e.capacity === null ? "No player limit" : e.capacity + " players") +
        (e.openInterest && open ? " · Leader selects seats" : "")}),
      !e.scheduleOnly&&e.raidMeta?.channel?h("span",{class:"rp-host",text:e.raidMeta.channel}):null,
      e.scheduleOnly ? null : h("div",{class:"rp-numbers"},h("strong",{text:replies.yes+" Yes"}),h("span",{text:replies.tentative+" tentative"}),
        h("span",{text:replies.no+" no"}),h("span",{text:c.confirmed==null?(c.accepted||0)+" accepted by organizer":c.confirmed+" confirmed"}),
        c.waitlisted>0?h("span",{text:c.waitlisted+" waitlisted"}):null,
        c.provisional>0?h("span",{text:c.provisional+" accepted tentative"}):null,
        replies.earlier>0?h("span",{text:replies.earlier+" before time change"}):null),
      e.capacity ? h("progress",{class:"rp-used",value:String(e.capacity-left(e)),max:String(e.capacity),
        "aria-label":(e.capacity-left(e))+" of "+e.capacity+(e.openInterest?" roster seats assigned":" signup places used")}) : null,
      !e.scheduleOnly&&!stopped&&end>at?roleBars357(h,e):null,
      needs.length ? h("div",{class:"rp-needs"},"Still needed",needs.map(r=>h("span",null,
        h("img",{alt:"",src:"/static/wow/role-"+(r==="damage"?"dps":r)+".png"}),remaining(e,r)+" "+roles[r]+(remaining(e,r)>1&&r!=="damage"?"s":"")))) : null,
      own && h("div",{class:"rp-own"+(previous?" rp-revisit":"")},
        previous?"Previous RSVP · ":"Your RSVP · ",own,decision?[" · ",h("strong",{class:"rp-response",
          "data-answer":place==="accepted"&&own==="Tentative"?"tentative":place||"unknown",text:decision})]:null,
        previous?" · Start changed, check your answer":""),
      e.scheduleOnly ? h("div",{class:"rp-bottom"},h("a",{class:"btn small",href:"#/apply",text:"Apply to join Olympus"})) :
      h("div",{class:"rp-bottom"}, h("a",{class:"btn small",href:link,text:checkSeat?"Review my seat":(e.isRaid?"View raid":"View event")+(open?" & RSVP":"")}),
        discordEventLink?.(e),
        h("a",{href:link+"/roster",text:e.openInterest?"Groups & signups":"Roster & waitlist"}))));
  card.querySelector(".rp-date").appendChild(raidSkin357(h,card,item.art));
  return card;
}

export async function renderRaidPlanner(body, options) {
  const {h, api, live, readFailureLine} = options;
  const scheduleOnly = options.scheduleOnly === true;
  let month = monthStart(new Date()), selected = "", generation = 0, events = [], createRaid = null;
  const title = h("h3"), grid = h("div", {class:"planner-days",role:"group","aria-label":"Filter agenda by day"});
  const status = h("p", {role:"status",class:"rp-count"}), agenda = h("div",{class:"rp-results"}), heading = h("h3");
  const button = (label, click) => h("button",{class:"rp-btn",type:"button",text:label,onclick:click});
  const link = (label, href, external = false) => h("a",{text:label,href,...(external ? {target:"_blank",rel:"noopener noreferrer"} : {})});
  let basicRaid = false;
  const schedule = button("Schedule a raid", () => {
    if (!live()) return;
    if (basicRaid) location.hash = "#/community/calendar/new/raid";
    else if (createRaid) createRaid();
  });
  const advanced = button("Templates & advanced setup", () => {
    if(live()&&createRaid)createRaid();
  });
  advanced.hidden=true;
  const newEvent = link("Schedule an event", "#/community/calendar/new");
  newEvent.hidden = true;
  newEvent.className = "btn";
  schedule.hidden = true;
  schedule.className = "btn rp-create";
  const allDays = button("Show full month", () => { selected = ""; draw(); search.focus(); });
  const select = (label, entries) => h("select",{"aria-label":label}, entries.map(([value,text])=>h("option",{value,text})));
  const filter = select("Filter raid agenda",[["all","All events"],["upcoming","Upcoming"],
    ...(scheduleOnly ? [] : [["mine","My signups"],["due","Needs my reply"],["open","Open roster places"]]),
    ["signup","Open signups"],["past","Past events"],...(scheduleOnly ? [] : [["cancelled","Cancelled"]])]);
  const size = select("Raid size",[["all","Any size"]]);
  const role = select("Role still needed",[["all","Any role"],["tank","Needs tanks"],["healer","Needs healers"],["damage","Needs damage"]]);
  const sort = select("Sort events",[["next","Upcoming first"],["time","Date ↑"],["late","Date ↓"],["space","Most open places"],["name","Title A–Z"]]);
  const search = h("input",{type:"search",role:"combobox",placeholder:scheduleOnly?"Raid or date…":"Raid, organizer or date…",maxlength:"90",
    autocomplete:"off","aria-label":scheduleOnly?"Find a raid or date":"Find a raid, organizer or date","aria-autocomplete":"list","aria-expanded":"false","aria-controls":"rp-suggestions"});
  const suggestions = h("div",{id:"rp-suggestions",role:"listbox","aria-label":"Matching raids",hidden:true});
  const reset = button("Reset", () => {
    selected=""; search.value=""; filter.value=size.value=role.value="all"; sort.value="next"; instances.reset();draw(); search.focus();
  });
  const filterBox = (text, control) => h("label",null,h("span",{text}),control);
  const nav = h("nav",{"aria-label":"Raid destinations",id:"rp-links"},
    options.canUseTools && link("Raid teams","#/community/raid-teams"),
    options.canUseTools && link("Discord divisions · 40-player Raid Leaders and server owner","#/community/raid-division"),
    options.canUseTools && link("Mount Olympus rosters","#/community/raid-teams/b2c1d187-bfaf-46ae-88c7-c8c78b7ac4b5"),
    link("Forever #raid-signups",signups,true),link("Forever #raid-announcements",announcements,true));
  const otherCalendar = link("Forever Raid-Helper calendar",raidHelper,true);
  const disclose=(label,id)=>{
    const control=button(label,()=>control.setAttribute("aria-expanded",String(control.getAttribute("aria-expanded")!=="true")));
    control.classList.add("rp-disclose");
    control.setAttribute("aria-expanded","false");
    control.setAttribute("aria-controls",id);
    return control;
  };
  const moreFilters=disclose("Filters & sort","rp-choices");
  const instances=instancePicker357(h,draw);
  const desk=h("div",{class:"raid-desk"});
  const density=density357(h,desk);
  const expandMonth=button("Show event titles",()=>{
    const wide=desk.classList.toggle("rp-wide");
    expandMonth.setAttribute("aria-pressed",String(wide));
    expandMonth.textContent=wide?"Compact calendar":"Show event titles";
    if(wide&&days.hidden)toggleDays.click();
  });
  expandMonth.setAttribute("aria-pressed","false");
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || "your local time zone";
  const days = h("div",{class:"rp-month-body"},h("div",{class:"planner-weekdays","aria-hidden":"true"},
    ["Mo","Tu","We","Th","Fr","Sa","Su"].map(text=>h("span",{text}))),grid);
  const toggleDays=button("Show calendar",()=>{
    const wasHidden=days.hidden;
    days.hidden=!wasHidden;
    toggleDays.setAttribute("aria-expanded",String(wasHidden));
    toggleDays.textContent=wasHidden?"Hide calendar":"Show calendar";
  });
  days.id="rp-days";
  days.hidden=window.matchMedia("(max-width:860px)").matches;
  toggleDays.setAttribute("aria-expanded",String(!days.hidden));
  toggleDays.setAttribute("aria-controls",days.id);
  if(!days.hidden)toggleDays.textContent="Hide calendar";
  const calendar = h("section",{class:"rp-month"},h("div",{class:"rp-month-head"},title,
    button("This month",()=>{month=monthStart(new Date());loadMonth();})),
    h("div",{class:"rp-arrows"},button("Previous month",()=>move(-1)),button("Next month",()=>move(1))),
    days,h("div",{class:"rp-month-foot"},toggleDays,expandMonth,h("p",{class:"rp-zone",text:"Times in "+zone.replaceAll("_"," ")})));
  const searchBox = h("div",{class:"rp-find"},search,suggestions);
  const controls = [search, filter, role, size, sort, reset];
  const filters = h("div",{class:"rp-filters"},searchBox,reset,moreFilters,h("div",{class:"rp-choices",id:"rp-choices"},
    filterBox("Show",filter),filterBox("Size",size),scheduleOnly ? null : filterBox("Role target",role),filterBox("Sort",sort),instances.root,density));
  const ownDates = h("details",{hidden:true},h("summary",{text:"Dates I scheduled"}));
  const ownList = h("div",{class:"stack"});
  ownDates.appendChild(ownList);
  async function moreDates(next) {
    const pending = h("p",{role:"status",text:"Loading your dates…"});
    ownList.appendChild(pending);
    try {
      const page = await api("GET","/api/community/raid-schedule?mine=1" + (next ? "&after=" + encodeURIComponent(next) : ""),undefined,{live});
      if (!live()) return;
      pending.remove();
      for (const date of page.dates) ownList.appendChild(link("Edit " + date.title + " · " + new Date(date.startsAt).toLocaleString() + " · Server " + serverDate394.format(new Date(date.startsAt)), "#/community/calendar/" + encodeURIComponent(date.id) + "/edit"));
      if (!next && !page.dates.length) ownList.appendChild(h("p",{text:"You have no upcoming dates to edit."}));
      if (page.next) {
        const more = button("More dates", () => { more.remove(); moreDates(page.next); });
        ownList.appendChild(more);
      }
    } catch (err) {
      if (live()) readFailureLine(pending,err,"Your dates could not be read.",() => { pending.remove(); moreDates(next); });
    }
  }
  ownDates.addEventListener("toggle", () => { if (ownDates.open && !ownList.childElementCount) moreDates(); });
  desk.append(
    h("header",{class:"rp-hero"},h("div",null,h("h2",{text:"Olympus Forever raid planner"}),
      h("p",{text:scheduleOnly ? "Browse the raid schedule here. Verify your guild character to see rosters and sign up." :
        "Sign up for each date. If the raid leader offers a seat, open the raid and confirm before the deadline. Keep existing signups for paired raids."})),
      h("div",{class:"btn-row"},schedule,advanced,newEvent),ownDates,disclose("Raid links","rp-links"),nav),
    h("div",{class:"rp-layout"},calendar,h("section",{class:"rp-agenda"},filters,
      h("div",{class:"rp-summary"},heading,status,allDays),agenda)));
  body.append(desk);
  const permissionStatus = h("p",{role:"status",class:"muted small"});
  desk.appendChild(permissionStatus);
  async function checkAccess() {
    if (!live()) return;
    permissionStatus.replaceChildren();
    try {
      const access = await api("GET","/api/community/raid-schedule?access=1",undefined,{live});
      if (!live()) return;
      basicRaid = access.canScheduleRaid === true;
      schedule.hidden = !createRaid && !basicRaid;
      advanced.hidden = !createRaid || !basicRaid;
      newEvent.hidden = access.canScheduleEvent !== true;
      if (options.attendanceEnabled && options.canUseTools && !scheduleOnly && access.canReviewAttendance === true) {
        const history = link("Attendance & no-shows", "#/community/raid-attendance");
        history.className = "btn";
        newEvent.after(history);
      }
      ownDates.hidden = !basicRaid || options.canUseTools;
    } catch (err) {
      if (live()) readFailureLine(permissionStatus,err,"Scheduling access could not be checked.",checkAccess);
    }
  }
  checkAccess();
  if (options.canUseTools) plannerSections(body, { ...options, onCalendarMode(mode) {
    if (mode==="open" || mode==="finish") nav.appendChild(otherCalendar);
    else otherCalendar.remove();
  }, onCreateReady(open) {
    if (!live()) return;
    createRaid = typeof open === "function" ? open : null;
    schedule.hidden = !createRaid && !basicRaid;
    advanced.hidden = !createRaid || !basicRaid;
  } });

  let shown=[], index=-1, suggestionsFor=[];
  function close() {
    index=-1; suggestionsFor=[]; suggestions.hidden=true; suggestions.replaceChildren();
    search.setAttribute("aria-expanded","false"); search.removeAttribute("aria-activedescendant");
  }
  function choose(item) {
    if (!live() || !suggestionsFor.includes(item)) return;
    close();
    if (scheduleOnly) { selected=key(item.start); search.value=""; draw(); }
    else location.hash="#/community/calendar/"+encodeURIComponent(item.e.id);
  }
  function suggest() {
    close();
    if (!search.value.trim() || !shown.length || !live()) return;
    suggestionsFor=shown.slice(0,6);
    for(const [i,item] of suggestionsFor.entries()){
      const opt=h("div",{role:"option",id:"rp-choice-"+i,"aria-selected":"false",onclick:()=>choose(item)},
        h("strong",{text:item.e.title}), h("small",{text:shortDate(item.start)+" · "+timeText(item.start)+
          (item.e.status==="cancelled" ? " · Cancelled" : item.e.organizer?.displayName ? " · "+item.e.organizer.displayName : "")}));
      opt.addEventListener("pointerdown",ev=>ev.preventDefault());
      suggestions.appendChild(opt);
    }
    suggestions.hidden=false; search.setAttribute("aria-expanded","true");
  }
  search.addEventListener("input",()=>{draw();suggest();});
  search.addEventListener("focus",suggest);
  search.addEventListener("blur",close);
  search.addEventListener("keydown",ev=>{
    if(ev.isComposing)return;
    if(ev.key==="Escape"&&!suggestions.hidden){ev.preventDefault();close();return;}
    if(ev.key==="Enter" && index>=0){ev.preventDefault();choose(suggestionsFor[index]);return;}
    if(ev.key!=="ArrowDown"&&ev.key!=="ArrowUp")return;
    if(suggestions.hidden)suggest();
    const opts=Array.from(suggestions.children);
    if(!opts.length)return;
    ev.preventDefault();
    index=ev.key==="ArrowDown"?(index+1)%opts.length:index<=0?opts.length-1:index-1;
    opts.forEach((opt,i)=>opt.setAttribute("aria-selected",String(index===i)));
    search.setAttribute("aria-activedescendant",opts[index].id);
    opts[index].scrollIntoView({block:"nearest"});
  });
  for(const input of [filter,size,role,sort])input.addEventListener("change",draw);
  function move(by) { month = monthStart(month,by); loadMonth(); }
  function draw() {
    if (!live()) return;
    close();
    const at = Date.now(), today=key(new Date(at)), raw=search.value.trim();
    const active=[filter,size,role,sort].filter(input=>input.selectedIndex>0).map(input=>input.selectedOptions[0].textContent);
    if(instances.selected.size)active.push(instances.root.querySelector("summary").textContent);
    moreFilters.textContent="Filters & sort"+(active.length?" · "+active.join(" · "):"");
    // Match a calendar date as a unit. A 20-player raid on the 18th must not match 12/20.
    const date=raw.match(/(?:^|\s)(?:(\d{4})-(\d{1,2})-(\d{1,2})|(\d{1,2})\/(\d{1,2})(?:\/(\d{4}))?)(?=\s|$)/);
    const tokens=fold(date?raw.replace(date[0]," "):raw).split(" ").filter(Boolean);
    const matches = events.filter(({e,words,start,end,art})=>{
      if(instances.selected.size&&!instances.selected.has(art.key))return false;
      if(date && (start.getMonth()+1!==Number(date[2]||date[4]) || start.getDate()!==Number(date[3]||date[5]) ||
         (date[1]||date[6]) && start.getFullYear()!==Number(date[1]||date[6])))return false;
      if(!tokens.every((t,i)=>{
        if(!/^\d+$/.test(t))return words.some(word=>word.includes(t));
        const previous=tokens[i-1];
        if(previous && previous.length>=3 && fold(start.toLocaleDateString(undefined,{month:"long"})).startsWith(previous))
          return Number(t)===start.getDate() || Number(t)===start.getFullYear();
        return words.includes(t);
      }))return false;
      if(size.value!=="all" && size.value!==String(e.capacity))return false;
      if(role.value!=="all" && (e.status!=="scheduled" || start<=at || !remaining(e,role.value)))return false;
      switch(filter.value){
        case "mine": return !!e.mine && e.mine.status!=="no";
        case "due": return isOpen(e,at) && (!e.mine || e.mine.changedSinceRsvp) ||
          e.status==="scheduled"&&start>at&&!e.mine?.changedSinceRsvp&&e.mine?.decision==="accepted"&&e.mine.status==="tentative";
        case "signup": return isOpen(e,at) && (e.openInterest||left(e)>0);
        case "upcoming": return e.status==="scheduled" && end>at;
        case "open": return isOpen(e,at) && (e.capacity===null || e.counts.accepted<e.capacity);
        case "past": return end<=at;
        case "cancelled": return e.status==="cancelled";
        default: return true;
      }
    });
    const tier = item => item.e.status==="cancelled" ? 2 : item.end<=at ? 1 : 0;
    const space = item => isOpen(item.e,at) ? left(item.e) : -1;
    matches.sort((a,b)=>{
      if(sort.value==="time")return a.start-b.start;
      if(sort.value==="late")return b.start-a.start;
      if(sort.value==="space")return space(b)-space(a)||a.start-b.start;
      if(sort.value==="name")return a.e.title.localeCompare(b.e.title)||a.start-b.start;
      return tier(a)-tier(b)||(tier(a) ? b.start-a.start : a.start-b.start);
    });
    // Advance by local dates, including during daylight-saving transitions.
    const end = monthStart(month,1), byDay=new Map();
    grid.replaceChildren();
    for(let pad=0;pad<(month.getDay()+6)%7;pad++)grid.appendChild(h("span",{"aria-hidden":"true"}));
    for(let date=new Date(month);date<end;date.setDate(date.getDate()+1)){
      const next=new Date(date);next.setDate(next.getDate()+1);
      const day=key(date),items=matches.filter(item=>item.start<next && item.end>date);
      byDay.set(day,items);
      const label=dayName(date)+", "+items.length+(items.length===1?" event":" events");
      const preview=items.slice(0,3).map(r=>(r.e.status==="cancelled"?"Cancelled · ":"")+timeText(r.start)+" "+r.e.title).join("\n");
      const state=items.length ? items.some(r=>tier(r)===0)?" rp-upcoming":" rp-past" : "";
      grid.appendChild(h("button",{type:"button",class:"planner-day"+state+(day===today?" is-today":""),
        "aria-label":label+(preview?" · "+preview:""),"aria-pressed":String(day===selected),"aria-current":day===today?"date":null,
        "data-date":day,onclick:()=>{
          selected=selected===day?"":day;draw();grid.querySelector('[data-date="'+day+'"]')?.focus();
        }},h("span",{text:String(date.getDate())}),items.length?[
          h("small",{text:String(items.length),"aria-hidden":"true"}),
          h("img",{class:"rp-day-icon",width:22,height:22,src:items[0].art.icon,alt:""}),
          h("span",{class:"rp-day-titles","aria-hidden":"true"},items.slice(0,3).map(item=>h("span",{
            class:item.e.status==="cancelled"?"rp-cancel":"",text:timeText(item.start)+" · "+item.e.title}))),
          h("span",{class:"rp-tip","aria-hidden":"true",text:preview+(items.length>3?"\n+"+(items.length-3)+" more":"")})
        ]:null));
    }
    shown=selected?byDay.get(selected)||[]:matches;
    heading.textContent=selected?dayName(new Date(selected+"T12:00:00")):"Month agenda";
    allDays.hidden=!selected;
    status.textContent=shown.length===1?"1 event":shown.length+" events";
    agenda.replaceChildren(...shown.map(item=>raidRow(h,item,at,options.discordEventLink)));
    if(!shown.length)agenda.appendChild(h("p",{class:"rp-empty",text:!events.length?"No events this month. Try another month.":
      selected?"No matching events on this day. Show the full month or reset the filters.":"No matching events. Try a shorter name or reset the filters."}));
  }
  async function loadMonth(focus = "") {
    const token=++generation,current=()=>token===generation&&live();
    close();selected=""; events=[]; shown=[]; title.textContent=monthName(month);heading.textContent="Month agenda";
    allDays.hidden=true;controls.forEach(input=>{input.disabled=true;});grid.replaceChildren();agenda.replaceChildren();
    status.textContent="Loading events…";
    const bounds=new URLSearchParams({from:month.toISOString(),to:monthStart(month,1).toISOString()});
    try {
      const rows=[],ids=new Set(),seen=new Set();
      let query=bounds,cursor;
      do {
        const data=await api("GET",(scheduleOnly?"/api/community/raid-schedule?":"/api/community/events?")+query,undefined,{live:current});
        if(!current())return;
        const list=scheduleOnly?data.raids:data.events;
        if(!Array.isArray(list))throw Error("Unreadable calendar");
        for(const event of list){
          if(!event||typeof event.id!=="string"||!event.id||ids.has(event.id))throw Error("Inconsistent calendar page");
          // Keep even an overfilled schedule response out of organizer search and autocomplete.
          ids.add(event.id);
          const {id,title,startsAt,endsAt,capacity,openPlaces,openInterest,signupClosesAt}=event;
          rows.push(prepare(scheduleOnly?{id,title,startsAt,endsAt,capacity,openPlaces,openInterest,signupClosesAt,status:"scheduled",scheduleOnly:true}:event));
        }
        cursor=scheduleOnly?data.next:data.nextCursor;
        if(cursor!==null&&(typeof cursor!=="string"||!cursor||seen.has(cursor)))throw Error("Invalid calendar cursor");
        if(cursor){seen.add(cursor);query=scheduleOnly?new URLSearchParams({...Object.fromEntries(bounds),after:cursor}):new URLSearchParams({cursor});}
      }while(cursor);
      events=rows;
      if(focus) {
        const match=events.find(item=>item.e.id===focus);
        if(match) selected=key(match.start);
      }
      const capacities=[...new Set([10,20,40,...events.map(r=>r.e.capacity)])].sort((a,b)=>(a??Infinity)-(b??Infinity));
      const old=size.value;
      size.replaceChildren(h("option",{value:"all",text:"Any size"}), ...capacities.map(n=>h("option",
        {value:String(n),text:n===null?"Unlimited":n+" players"})));
      size.value=capacities.some(n=>String(n)===old)?old:"all";
      controls.forEach(input=>{input.disabled=false;});draw();
    } catch(err) {
      if(current())readFailureLine(status,err,"This month’s events could not be read.",()=>loadMonth(focus));
    }
  }
  if (/^[\w-]{22}$/.test(options.focusRaid || "")) {
    const token=generation;
    try {
      const answer=await api("GET","/api/community/raid-schedule?id="+encodeURIComponent(options.focusRaid),undefined,{live});
      if(!live() || token!==generation)return;
      const date=answer.raids.find(e=>e.id===options.focusRaid);
      if(date){month=monthStart(new Date(date.startsAt));return loadMonth(date.id);}
      desk.prepend(h("p",{role:"status",text:"This raid is no longer listed. Here is the current month."}));
    } catch(err) {
      if(!live() || token!==generation)return;
      desk.prepend(h("p",{role:"status",text:"The selected raid could not be loaded. Here is the current month."}));
    }
  }
  await loadMonth();
}
