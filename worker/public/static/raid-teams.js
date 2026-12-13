const API = "/api/community/raid-teams";
const CHARTER_RETRY_DELAY_MS = 1000;
export function postRaidTeam316(api,target,payload,options) {
  return api("POST",API,{...payload,...target},options);
}
const unresolvedByOwner = new WeakMap();
function decisionKind(b) {
  if(b.area!=="team")return null;
  if(b.action==="transfer" || b.action==="remove")return b.action;
  return b.action==="decide" && b.state==="declined" ? "decline" : null;
}
function receiptMatches(body,result) {
  if (!result || typeof result!=="object" || Array.isArray(result)) return false;
  if(decisionKind(body))return result.ok===true && result.operationId===body.operationId && result.decision===decisionKind(body);
  if (body.area!=="calendar") return result.ok===true && (body.action!=="create" || result.id===body.id);
  if (body.action==="schedule") return Array.isArray(result.eventIds) && result.eventIds.length===body.occurrences &&
    new Set(result.eventIds).size===result.eventIds.length && result.eventIds.every(id=>typeof id==="string" && /^[A-Za-z0-9_-]{22}$/.test(id));
  if (result.eventId!==body.eventId) return false;
  if (body.action==="attendance") {
    const reason=["late","left_early"].includes(body.state)?body.state:null;
    return result.state===(reason?"present":body.state) && (result.attendanceReason??null)===reason && result.attendanceRevision===body.attendanceRevision+1;
  }
  if (body.action==="decideSeat") return result.decision===body.decision && result.decisionRevision===body.decisionRevision+1;
  if (body.action==="rsvp") return result.answer===body.answer || result.answer==="waitlisted" && ["confirmed","late"].includes(body.answer);
  return result.revision===body.revision+1;
}
function textMatches(stored,input) {
  return typeof (input??"")==="string" && stored===(input??"").trim().normalize("NFC");
}
function zoneMatches(stored,input) {
  if(typeof stored!=="string" || typeof input!=="string")return false;
  const canonical=zone=>new Intl.DateTimeFormat("en-US",{timeZone:zone.trim()}).resolvedOptions().timeZone;
  try{return canonical(stored)===canonical(input);}catch{return false;}
}
function charterMatches(b,team) {
  if (team?.id!==b.teamId || !(team.revision>b.revision) || team.capacity!==b.capacity || team.status!==b.status) return false;
  if(!["name","philosophy","schedule","loot","expectations","needs"].every(k=>textMatches(team[k],b[k])) || !zoneMatches(team.timezone,b.timezone))return false;
  const roles=b.roleNeeds??[], windows=b.weeklyWindows===undefined?[]:b.weeklyWindows;
  if (!Array.isArray(roles) || !Array.isArray(team.roleNeeds) || roles.length!==team.roleNeeds.length ||
      !roles.every((role,i)=>role===team.roleNeeds[i])) return false;
  if (!Array.isArray(windows) || !Array.isArray(team.weeklyWindows) || windows.length!==team.weeklyWindows.length) return false;
  // The Worker stores windows in chronological order. Keep the original payload intact for retries.
  const ordered=[...windows].sort((a,b)=>a.day-b.day||a.start.localeCompare(b.start)||a.end.localeCompare(b.end));
  return ordered.every((w,i)=>w.day===team.weeklyWindows[i]?.day && w.start===team.weeklyWindows[i]?.start && w.end===team.weeklyWindows[i]?.end);
}
function readShowsChange(b,d) {
  if (!d) return false;
  if (b.area==="calendar") {
    const event=d.events?.find(e=>e.eventId===b.eventId);
    if (!event || b.startsAt!==undefined && event.startsAt!==b.startsAt) return false;
    if (b.action==="cancel") return event.status==="cancelled" && event.revision>b.revision;
    if (b.action==="rsvp") {
      const own=d.roster?.find(s=>s.ownSeat===1);
      const same=event.answer===b.answer || event.answer==="waitlisted" && own?.ownRequestedAnswer===b.answer;
      return same && event.rsvpRevision===b.rsvpRevision+1 && (!b.playerClass || own?.ownClass===b.playerClass && (own.ownSpec??null)===(b.spec??null)) &&
        (!b.flexRole || own?.ownRaidRole===b.flexRole);
    }
    if (b.action==="deadline") return event.revision===b.revision+1 && event.startsAt-event.signupClosesAt===b.minutes*60;
    if (b.action==="decideSeat") return event.revision===b.revision && d.roster?.some(s=>s.seatId===b.seatId && s.requestedSeat===1 &&
      s.signupRevision===b.signupRevision && s.decisionRevision===b.decisionRevision+1 && (b.decision==="bench"?s.answer==="waitlisted":["confirmed","late"].includes(s.answer)));
    if (b.action==="attendance") {
      const reason=["late","left_early"].includes(b.state)?b.state:null;
      return d.roster?.some(s=>s.seatId===b.seatId && s.attendance===(reason?"present":b.state) && (s.attendanceReason??null)===reason && s.attendanceRevision===b.attendanceRevision+1);
    }
    if (b.action==="edit") {
      return event.revision>b.revision && textMatches(event.title,b.title) && zoneMatches(event.timezone,b.timezone) &&
        wallTime(event.startsAt,event.timezone)===b.localStart &&
        event.durationMin===b.durationMin && event.assemblyMinutes===(b.assemblyMinutes??0) &&
        textMatches(event.preparation,(b.preparation??"").replace(/\r\n?/g,"\n"));
    }
    return false;
  }
  if (b.action==="create") return d.isLeader && d.team?.id===b.id;
  if (b.action==="edit") return charterMatches(b,d.team);
  if (b.action==="profile") return d.profile?.revision>b.revision && d.profile.guid===b.guid && !!d.profile.listed===b.listed &&
    d.profile.role===b.role && ["playerClass","spec","availability","notes"].every(key=>textMatches(d.profile[key],b[key]));
  if (b.action==="forget") return d.mine?.id!==b.seatId;
  if (b.action==="apply") return d.mine?.revision>b.revision && d.mine.state==="submitted" && d.mine.role===b.role &&
    textMatches(d.mine.note,b.note) && d.characters?.some(c=>c.guid===b.guid && c.name===d.mine.character);
  const seat=[d.mine,...(d.applications||[]),...(d.members||[])].find(s=>s && s.id===b.seatId && s.revision>b.revision);
  if (!seat) return false;
  if (b.action==="respond" || b.action==="decide") return seat.state===b.state;
  if (b.action==="leave") return seat.state==="withdrawn";
  if (b.action==="officer") return !!seat.isOfficer===b.enabled;
  if (b.action==="group") return seat.groupNumber===b.groupNumber;
  return false;
}
const HOME = "#/community/raid-teams";
const PRIME_CHARTER = "b2c1d187-bfaf-46ae-88c7-c8c78b7ac4b5";
const ROLES = { tank: "Tank", healer: "Healer", melee: "Melee damage", ranged: "Ranged damage", flex: "Flexible" };
const STATUS = { forming: "Forming", recruiting: "Recruiting", full: "Full", reserves: "Recruiting reserves", inactive: "Inactive" };
const SEATS = { applied: "Application submitted", submitted: "Application submitted", offered_primary: "Primary place offered",
  offered_reserve: "Reserve place offered", primary: "Primary raider", reserve: "Reserve raider", waitlisted: "Waitlisted", declined: "Declined", withdrawn: "Withdrawn" };
const myZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
function wallTime(epoch,timezone) {
  const parts=Object.fromEntries(new Intl.DateTimeFormat("en-GB",{year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23",timeZone:timezone}).formatToParts(new Date(epoch*1000)).map(p=>[p.type,p.value]));
  return parts.year+"-"+parts.month+"-"+parts.day+"T"+parts.hour+":"+parts.minute;
}
const dateTime = (epoch, timezone) => new Intl.DateTimeFormat(undefined, {
  weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZoneName: "short", timeZone: timezone,
}).format(new Date(epoch * 1000));
const requestId = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(16)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "");

export function personalTeamAttendanceLabel(h,event) {
  if(!event.teamId||!event.id)return h("span",{text:event.title});
  const href=HOME+"/"+encodeURIComponent(event.teamId)+"/calendar/"+encodeURIComponent(event.id);
  return h("a",{href,text:event.title});
}

export async function renderRaidTeams(root, parts, { h, frame, api, live, explain, refreshCommunity, owner, applicationSpecs={} }) {
  root.classList.add("raid-teams");
  const link = (title, href) => h("a", { class: "btn small", href, text: title });
  const button = (title, onclick, primary = false) => h("button", { class: "btn" + (primary ? " primary" : " small"), type: "button", text: title, onclick });
  const row = (...els) => h("div", { class: "btn-row" }, ...els);
  const p = (text, cls = "muted") => h("p", { class: cls, text });
  const section = (title, ...kids) => h("section", { class: "card stack" }, h("h3", { text: title }), ...kids);
  const goTeam = (id) => HOME + "/" + encodeURIComponent(id);
  const field = (label, input, hint) => h("label", { class: "field" }, h("span", { class: "lab", text: label }), input, hint && h("span", { class: "hint below", text: hint }));
  const input = (name, value = "", extra = {}) => h("input", { name, value: value ?? "", ...extra });
  const area = (name, value = "", extra = {}) => h("textarea", { name, rows: 3, ...extra }, value || "");
  const options = (name, choices, value) => h("select", { name }, ...Object.entries(choices).map(([key, label]) => h("option", { value: key, selected: String(value) === key, text: label })));
  const facts = (pairs) => h("dl", { class: "kv" }, ...pairs.flatMap(([key, val, answer]) => val || val === 0 ?
    [h("dt", {text:key}), h("dd", {text:String(val),class:answer?"rp-response":null,"data-answer":answer})] : []));
  const notice = h("p", { role: "status", class: "raid-feedback", tabindex: "-1" });
  const main = h("div", { class: "stack" });
  const tab = parts[0] || "", teamRoute = tab && !["players","profile","new","schedule"].includes(tab);
  // Occurrence IDs are 22 characters. These shorter calendar routes use the same
  // operation key so an unresolved submit cannot be duplicated by changing views.
  const splitKey=parts[1]==="calendar"&&/^(main|[ab][12]?)$/.test(parts[2]||"")?parts[2]:null;
  const splitUrl=(t,v)=>goTeam(t.id)+"/calendar/"+v.key;
  const voiceLink=v=>v?.voiceUrl&&/^https:\/\/discord\.com\/channels\/1578862258392408185\/[1-9]\d{16,19}$/.test(v.voiceUrl)?
    h("a",{class:"btn small",target:"_blank",rel:"noopener noreferrer",href:v.voiceUrl,text:"Open voice room"}):null;
  const routes = [["", "Find a team"], ["players", "Find raiders"], ["profile", "My raider profile"], ["schedule", "My next raid"]];
  root.replaceChildren(h("nav", { class: "btn-row", "aria-label": "Raid recruitment" },
    ...routes.map(([path,title]) => h("a", { class: "btn small", href: HOME + (path ? "/" + path : ""), "aria-current": path === tab ? "page" : null, text:title }))),
    notice, main);
  const read = (path) => api("GET", path, undefined, { live });
  if (!live()) return;
  let busy = false, generation = 0;
  // The calendar list and each occurrence can submit the same operations.
  const operationKey=parts[1]==="calendar"?parts.slice(0,2).join("/"):parts.join("/");
  let shared=unresolvedByOwner.get(owner);
  if (!shared) { shared={attempts:new Map()}; unresolvedByOwner.set(owner,shared); }
  const attempts=shared.attempts,view={operationKey,live,showReply};
  shared.view=view;
  let showingAccessWarning = false;
  function report(text, error = false) {
    showingAccessWarning = false;
    notice.textContent = text;
    notice.className = error ? "raid-feedback err" : "raid-feedback";
    if (error) notice.focus();
  }
  function errors(err, fallback) {
    const known = {
      other_primary_commitment: "This team’s weekly raid times overlap another primary commitment in the next eight weeks. Review both schedules before accepting.",
      stale: "This record changed. Refresh it before making another change.",
      stale_revision: "This record changed. Refresh it before making another change.",
      full: "This team has no open places for this offer.",
      verified_character_required: "Link a current guild character before continuing.",
    };
    return known[err?.data?.error] || explain(err, fallback);
  }
  function form(label, fields, save, title, primary = true) {
    const submit = h("button", { type:"submit", class: "btn" + (primary ? " primary" : " small"), text: title });
    const f = h("form", { class: "stack", "aria-label": label }, ...fields, row(submit));
    f.addEventListener("submit", (e) => { e.preventDefault(); if (!busy && !attempts.has(operationKey)) save(Object.fromEntries(new FormData(f)), f); });
    return f;
  }
  let refresh;
  const checkAccessButton = () => button("Check current access", () => refresh(true));
  async function refreshAccess(error) {
    main.replaceChildren();
    report(errors(error,"Your current access could not be confirmed."),true);
    showingAccessWarning = true;
    await refreshCommunity({live});
  }
  function controlsFor(attempt,text,checked=false) {
    if(checked)attempt.checked=true;
    report([attempt.refusal,text].filter(Boolean).join(" "),true);
    notice.append(" ",button("Retry the same request",()=>submit(attempt,true)), " ",
      button("Check the current record",()=>checkOriginal(attempt)));
    if(attempt.checked) notice.append(" ",button("Stop retrying and reload current access",async()=>{
      if(!live() || busy || attempt.sending || attempts.get(operationKey)!==attempt)return;
      busy=true;
      attempts.delete(operationKey);
      main.replaceChildren();
      try {
        await refreshCommunity({live});
        if(live() && await refresh()) report(["You stopped retrying. The original result remains unconfirmed.",attempt.refusal,"Review the current record before taking another action."].filter(Boolean).join(" "));
      } finally {busy=false;main.inert=false;}
    }));
  }
  async function checkOriginal(attempt) {
    if (!live() || busy || attempt.sending || attempts.get(operationKey)!==attempt) return;
    busy=true;
    const b=JSON.parse(attempt.bytes);
    try {
      let d;
      const kind=decisionKind(b);
      if (kind) {
        const query=new URLSearchParams({receipt:b.operationId,decision:kind,seat:b.seatId,revision:String(b.revision)});
        if(kind==="transfer")query.set("charterRevision",String(b.charterRevision));
        const receipt=await read(API+"/"+encodeURIComponent(b.teamId)+"?"+query.toString());
        if(!live() || attempts.get(operationKey)!==attempt)return;
        if(receipt?.operationId!==b.operationId || receipt.decision!==kind || !["applied","different","unrecorded"].includes(receipt.state))
          throw new Error("The original receipt could not be read.");
        if(receipt.state==="applied") {
          attempts.delete(operationKey);
          if(await refresh())report("The original decision was recorded.");
        } else {
          controlsFor(attempt,receipt.state==="different" ? "This reference belongs to a different decision. This request is unconfirmed." :
            "There is no receipt for this exact decision at this check. You may retry it or stop without sending another request.",true);
        }
        return;
      }
      if (b.action==="create") d=await read(API+"/"+encodeURIComponent(b.id));
      else if (b.area==="calendar" && b.eventId) d=await read(API+"/"+encodeURIComponent(b.teamId)+"/calendar?eventId="+encodeURIComponent(b.eventId));
      else d=await refresh();
      if (!live() || attempts.get(operationKey)!==attempt) return;
      if (readShowsChange(b,d)) {
        attempts.delete(operationKey);
        if (b.action==="create") { location.hash=goTeam(b.id); return; }
        if (await refresh()) report("The current record confirms the requested change.");
      } else {
        if(d && b.area==="calendar" && b.eventId) await refresh();
        if(live() && attempts.get(operationKey)===attempt) controlsFor(attempt,"The current record does not confirm the original request. You can retry it or stop here.",true);
      }
    } catch(e) {
      if(!live())return;
      if(e?.status===403 || e?.status===503) await refreshAccess(e);
      if(live())controlsFor(attempt,"The check could not confirm the original request.",true);
    } finally {busy=false;main.inert=attempts.has(operationKey);}
  }
  function write(target, payload, message, success, conflict) {
    if (busy || !live() || attempts.has(operationKey)) return;
    const body={...payload,...target};
    if(decisionKind(body))body.operationId=requestId();
    return submit({bytes:JSON.stringify(body),message},false,success,conflict);
  }
  async function submit(attempt,retry,success,conflict) {
    if (busy || attempt.sending || !live() || (retry && attempts.get(operationKey)!==attempt)) return;
    attempt.sending=true;
    main.inert = true;
    report(retry?"Checking the original request…":"Saving…");
    const b=JSON.parse(attempt.bytes);
    attempts.set(operationKey,attempt);
    let result,error;
    try {
      result = await postRaidTeam316(api,{},b,{ live });
      if (!receiptMatches(b,result)) throw Object.assign(new Error("Unreadable receipt."),{status:200,data:{error:"unreadable_answer"}});
      attempts.delete(operationKey);
    } catch (e) {
      error=e;
      const uncertain=!e?.status || e.status>=500 || e.data?.error==="unreadable_answer";
      if(!uncertain && !retry) attempts.delete(operationKey);
      if(!uncertain && retry)attempt.refusal=errors(e,"The retry was refused.");
    } finally {attempt.sending=false;}
    const current=shared.view;
    if(current.operationKey===operationKey && current.live()) {
      await current.showReply(attempt,b,result,error,current===view?success:null,current===view?conflict:null);
    }
  }
  async function showReply(attempt,b,result,e,success,conflict) {
    busy=true;
    try {
      if(!e) {
        if (success) {
          // A readback that is missing or superseded owns its own feedback.
          if (await success(result)===false) return;
        }
        else if (b.action==="create") location.hash=goTeam(b.id);
        else if (!await refresh()) return;
        if (live()) report(b.action==="rsvp" && result.answer==="waitlisted"?"Your RSVP is saved. You are on the waitlist.":attempt.message);
        return;
      }
      if(!live())return;
      if(e?.status===403 || e?.status===503) {
        await refreshAccess(e);
        if(!live())return;
        if(!attempts.has(operationKey)) {notice.append(" ",checkAccessButton());return;}
      }
      if(attempts.has(operationKey)) {
        controlsFor(attempt,"The save result is unknown. The original request is held for an identical retry or a readback.");
        return;
      }
      report(errors(e, "The change could not be saved. Check the latest record before trying again."), true);
      if (e?.data?.error === "other_primary_commitment" && conflict) conflict();
      else if (e?.status === 409 || !e?.status) notice.append(" ", button("Refresh current record", () => refresh()));
    } finally { busy = false; main.inert = attempts.has(operationKey); }
  }
  function details(label, content) {
    return h("details", {class:"raid-details"}, h("summary", {text:label}), content);
  }
  function charSelect(chars, chosen) {
    return field("Verified character", options("guid", Object.fromEntries(chars.map(c => [c.guid,c.name])), chosen));
  }
  function verifyNotice() {
    return p("To take a roster place, verify your guild character in Discord’s Olympus verification guide, then return here.");
  }
  const days={1:"Monday",2:"Tuesday",3:"Wednesday",4:"Thursday",5:"Friday",6:"Saturday",7:"Sunday"};
  const timingLabel=t=>(t.weeklyWindows||[]).map(w=>days[w.day]+" "+w.start+"–"+w.end+(w.end<w.start?" (+1 day)":"")).join(", ");
  const filters={q:"",status:"",role:"",timezone:"",class:"",spec:"",teamRole:"",style:"",day:"",from:"",to:""};
  let page = 1, chosenGuid = "", calendarAfter = "";
  function directoryPath() {
    const params = new URLSearchParams({teamPage:String(tab === "players" ? 1 : page), playerPage:String(tab === "players" ? page : 1)});
    for (const [key,value] of Object.entries(filters)) if (value) params.set(key,value);
    if (filters.day || filters.from || filters.to) params.set("viewerZone",myZone());
    return API + "?" + params.toString();
  }
  function readCharterAccess(phase) {
    return api("GET", directoryPath(), undefined, { live, headers: { "X-Olympus-Charter-Check": phase } });
  }
  async function readInitialCharter(seq) {
    try {
      return await readCharterAccess("initial");
    } catch (error) {
      const status = error?.status;
      const unreadable = status >= 200 && status < 300 && error.data?.error === "unreadable_answer";
      const gatewayUnavailable = status >= 520 && status <= 524;
      if (!unreadable && !gatewayUnavailable && ![0, 408, 500, 502, 503, 504].includes(status)) throw error;
      if (!live() || seq !== generation) return;
      report("Checking charter access again…");
      await new Promise(resolve => setTimeout(resolve, CHARTER_RETRY_DELAY_MS));
      if (!live() || seq !== generation) return;
      try {
        return await readCharterAccess("auto_retry");
      } finally {
        if (live() && seq === generation) report("");
      }
    }
  }
  function weeklyEditor(windows) {
    const list=h("div",{class:"stack"}),addButton=button("Add weekly time",()=>add({day:1,start:"",end:""}));
    let sequence=0;
    function add(w) {
      if(list.children.length>=7)return;
      const i=++sequence;
      const day=options("windowDay"+i,days,w.day),start=input("windowStart"+i,w.start,{type:"time",required:true}),
        end=input("windowEnd"+i,w.end,{type:"time",required:true});
      const entry=h("div",{class:"raid-week-window"},field("Day",day),field("Starts",start),field("Ends",end),
        button("Remove time",()=>{entry.remove();addButton.disabled=false;}));
      list.append(entry);addButton.disabled=list.children.length>=7;
    }
    for(const w of windows||[])add(w);
    return h("fieldset",{class:"stack"},h("legend",{text:"Weekly raid times"}),list,addButton,
      p("Use the team’s time zone. An end before the start means the raid continues after midnight."));
  }
  function charterPayload(formData) {
    const data={...formData},weeklyWindows=[],roleNeeds=[];
    for(const key of Object.keys(formData)){
      const day=/^windowDay(\d+)$/.exec(key);
      if(day){
        const i=day[1];weeklyWindows.push({day:Number(data[key]),start:data["windowStart"+i],end:data["windowEnd"+i]});
        delete data[key];delete data["windowStart"+i];delete data["windowEnd"+i];
      }
      if(key.startsWith("needRole_")){roleNeeds.push(key.slice(9));delete data[key];}
    }
    return {...data,capacity:Number(data.capacity),weeklyWindows,roleNeeds};
  }
  function charterFields(t) {
    return [
      field("Team name", input("name",t.name,{required:true,maxlength:64})),
      h("div",{class:"grid two"},
        field("Recruitment", options("status",STATUS,t.status || "forming")),
        field("Primary roster capacity", input("capacity",t.capacity || 40,{type:"number",min:1,max:100,required:true}),
          "A 40-player charter includes eight groups of five, two 20-player rosters and four 10-player rosters.")),
      field("Raid schedule", input("schedule",t.schedule,{maxlength:240,required:true,placeholder:"e.g. Tuesday and Thursday, 8–11 p.m."})),
      field("Schedule time zone",input("timezone",t.timezone || myZone(),{maxlength:64,required:true,placeholder:"America/Chicago"})),
      weeklyEditor(t.weeklyWindows),
      field("Raiding style",input("philosophy",t.philosophy,{maxlength:80,placeholder:"e.g. Beginner-friendly progression"})),
      h("fieldset",{class:"stack"},h("legend",{text:"Recruiting for"}),row(...Object.entries(ROLES).map(([key,label])=>
        h("label",null,input("needRole_"+key,"yes",{type:"checkbox",checked:(t.roleNeeds||[]).includes(key)})," "+label)))),
      field("Classes, specializations or other needs",input("needs",t.needs,{maxlength:160})),
      field("Loot rules and hard reserves",area("loot",t.loot,{required:true,maxlength:1000}),"Disclose reserved items and who can receive them before players accept a place."),
      field("Attendance, bench and preparation expectations",area("expectations",t.expectations,{maxlength:1000})),
    ];
  }
  function rosterCapacity(t) {
    const primary = t.primaryOccupied ?? t.primaryCount;
    const reserve = t.reserveOccupied ?? t.reserveCount;
    const held = primary - t.primaryCount + reserve - t.reserveCount;
    return primary+" / "+t.capacity+" primary places occupied · "+reserve+" reserve"+(held>0?" · "+held+" held pending verification":"");
  }
  function drawDirectory(d) {
    const players = tab === "players";
    const rows = players ? d.players : d.teams;
    const searchForm = form("Filter listings", [h("div",{class:"grid two"},
      field("Search", input("q",filters.q,{type:"search",maxlength:100,placeholder:players ? "Character, specialization or availability" : "Team name, raid day or open role"})),
      players ? field("Raid role",options("role",{"":"All roles",...ROLES},filters.role)) : field("Recruitment",options("status",{"":"All statuses",...STATUS},filters.status))),
      players ? h("div",{class:"grid two"},field("Class",input("class",filters.class,{maxlength:40})),field("Specialization",input("spec",filters.spec,{maxlength:80}))) : h("div",{class:"stack"},
        h("div",{class:"grid two"},field("Open raid role",options("teamRole",{"":"All roles",...ROLES},filters.teamRole)),field("Raiding style",input("style",filters.style,{maxlength:80}))),
        h("div",{class:"grid two"},field("Team time zone",input("timezone",filters.timezone,{maxlength:64,placeholder:"All time zones"})),
          field("Raid day in "+myZone(),options("day",{"":"Any day",...days},filters.day))),
        h("div",{class:"grid two"},field("Earliest start in "+myZone(),input("from",filters.from,{type:"time"})),
          field("Latest start in "+myZone(),input("to",filters.to,{type:"time"}))))],
    (data) => { Object.assign(filters,data); page=1; refresh(); }, "Filter listings", false);
    const next = players ? d.nextPlayers : d.nextTeams;
    const pager = row(page > 1 && button("Previous page", () => {page--;refresh();}),
      next && button("Next page", () => {page++;refresh();}));
    const cards = rows.map(t => players
      ? section(t.character,facts([["Role",ROLES[t.role]],["Class",t.playerClass],["Specialization",t.spec],["Availability",t.availability],["About this raider",t.notes]]))
      : h("article",{class:"card raid-team-card"},h("div",{class:"card-head"},
        h("h3",null,h("a",{href:goTeam(t.id),text:t.name})),h("span",{class:"badge",text:STATUS[t.status]})),
        facts([["Raid lead",t.leader],["Schedule",[timingLabel(t),t.schedule,t.timezone].filter(Boolean).join(" · ")],["Roster",rosterCapacity(t)],
          ["Recruiting for",[...(t.roleNeeds||[]).map(r=>ROLES[r]),t.needs].filter(Boolean).join(", ")],["Raiding style",t.philosophy]]),
        h("a",{href:goTeam(t.id),text:t.id===PRIME_CHARTER&&t.capacity===40?"Mount Olympus · 40, 20 and 10-player rosters":"View charter and roster"})));
    const aside = players ? link("Edit my listing",HOME+"/profile") : link("Create a team",HOME+"/new");
    const places=!players && d.myTeams?.length ? section("My teams and applications",h("ul",{class:"raid-member-list"},...d.myTeams.map(m=>h("li",null,h("a",{href:goTeam(m.teamId),text:m.name})," · "+(SEATS[m.state]||m.state))))) : null;
    main.replaceChildren(frame(players ? "Find raiders" : "Find a raid team",aside,places,searchForm,rows.length ? h("div",{class:"grid two mt"},...cards)
      : p(Object.values(filters).some(Boolean) ? "No listings match these filters." : players ? "No raiders have listed themselves yet." : "No raid teams are listed yet."),pager));
  }
  function drawProfile(d) {
    const model=d.profile || {}, chars=d.characters || [];
    if (!chars.length) {
      main.replaceChildren(frame("My raider profile",null,verifyNotice()));
      return;
    }
    const f=form("My raider profile",[charSelect(chars,model.guid), field("Preferred role",options("role",ROLES,model.role || "flex")),
      field("Class",input("playerClass",model.playerClass,{maxlength:40})),field("Specialization",input("spec",model.spec,{maxlength:80})),
      field("Availability with time zone",input("availability",model.availability,{maxlength:240})),
      field("Raider introduction",area("notes",model.notes,{maxlength:400})),
      h("label",null,input("listed","yes",{type:"checkbox",checked:model.listed})," List my character, preferred role, specialization, availability and introduction in Find raiders.")],
      data=>write({area:"team"},{...data,action:"profile",listed:data.listed==="yes",revision:model.revision || 0},"Raider profile saved."),"Save profile");
    main.replaceChildren(frame("My raider profile",null,f));
  }
  function drawCreate(d) {
    if (!d.characters.length) {main.replaceChildren(frame("Create a raid team",null,verifyNotice())); return;}
    const id=crypto.randomUUID();
    const f=form("Create a raid team",[charSelect(d.characters),field("Your role",options("role",ROLES,"flex")),...charterFields({})],
      data=>write({area:"team"},{...charterPayload(data),id,action:"create"},"Team created.",res=>{location.hash=goTeam(res.id||id);}),"Publish charter");
    main.replaceChildren(frame("Create a raid team",link("Find a team",HOME),f));
  }

  function ownSeat(detail) {
    const team=detail.team, mine=detail.mine, target={area:"team",teamId:team.id};
    const chars=detail.characters || [];
    const apply=() => form("Apply to "+team.name,[charSelect(chars,mine?.guid),
      field("Raid role",options("role",ROLES,mine?.role || "flex")),
      field("Message to this team’s leadership",area("note","",{maxlength:500}),"Only you and this team’s managers can read your application message.")],
      data=>write(target,{...data,action:"apply",revision:mine?.revision || 0},"Application submitted."),"Submit application");
    if (!mine || ["declined","withdrawn"].includes(mine.state)) {
      return section("My application",mine && row(p("Last application: "+SEATS[mine.state]),button("Forget closed application",()=>write(target,{action:"forget",seatId:mine.id,revision:mine.revision},"Closed application removed."))),
        ["full","inactive"].includes(team.status) ? p("This team is closed to applications.") : chars.length ? apply() : verifyNotice());
    }
    const seat={seatId:mine.id,revision:mine.revision};
    const controls=row();
    if (["offered_primary","offered_reserve"].includes(mine.state)) {
      const response={...seat,action:"respond",state:mine.state==="offered_primary"?"primary":"reserve"};
      controls.append(button("Accept "+(response.state==="primary"?"primary":"reserve")+" place",()=>write(target,response,
        "Roster place confirmed.",null,()=>{
          const confirm=button("I checked both schedules · accept this place",()=>write(target,{...response,confirmOverlap:true},"Roster place confirmed."));
          notice.append(" ",confirm);
        }),true));
    }
    const active=["primary","reserve"].includes(mine.state);
    if (detail.ownsCharter===true) {
      controls.append(p(detail.isLeader?"Transfer team leadership before leaving this raid team.":"You own this charter. Restore verification of its founding character, then transfer team leadership before leaving."));
    } else if (!detail.isLeader) {
      controls.append(details(active?"Leave this raid team":"Withdraw application",button(active?"Confirm leave team":"Confirm withdrawal",()=>write(target,
        active?{action:"leave",...seat}:{action:"respond",...seat,state:"withdrawn"},active?"You left the raid team.":"Application withdrawn."))));
    }
    return section(active?"My roster place":"My application",facts([["Character",mine.character],["Status",SEATS[mine.state]||mine.state],
      ["Raid role",ROLES[mine.role]],["Application message",mine.note]]),controls);
  }
  let activeDivision="main";
  function raidRoleIcon(role) {
    if(!Object.hasOwn(ROLES,role))return null;
    const icon=role==="melee"||role==="ranged"?"dps":role;
    return h("img",{class:"rd-role-icon",alt:"",width:22,height:22,src:"/static/wow/role-"+icon+".png"});
  }
  function divisionBoard(detail) {
    const t=detail.team, primaries=detail.members.filter(m=>m.state==="primary");
    const awaiting=primaries.filter(m=>!m.groupNumber);
    const ready=awaiting.filter(m=>m.isLeader||m.isOfficer);
    const assigned=primaries.length-awaiting.length;
    const held=t.primaryOccupied>t.primaryCount;
    // Only the server can supply division calendars and voice links. Smaller
    // charters also use groups of five and may already use high group numbers.
    const divisions=detail.divisions||[];
    if(!divisions.length&&![10,20].includes(t.capacity))return null;
    const singles=Array.from({length:8},(_,i)=>i+1).filter(n=>n<=t.capacity/5||primaries.some(m=>m.groupNumber===n));
    const splits=divisions.length?divisions:[{key:"main",label:t.capacity+" players",size:t.capacity,
      groups:singles,seatIds:primaries.filter(m=>m.groupNumber).map(m=>m.id),
      leads:primaries.filter(m=>m.isLeader).map(m=>m.character)}];
    const view=h("div",{class:"stack rd-view"});
    const tabs=splits.map(v=>button(v.label,()=>show(v)));
    function show(v) {
      activeDivision=v.key;
      tabs.forEach((b,i)=>{
        b.setAttribute("aria-pressed",String(v===splits[i]));
        b.classList.toggle("primary",v===splits[i]);
      });
      const seats=primaries.filter(m=>v.seatIds.includes(m.id)&&v.groups.includes(m.groupNumber));
      const available=v.groups.filter(n=>seats.filter(m=>m.groupNumber===n).length<5);
      const assign=detail.canManage&&ready.length&&available.length?details("Seat a raid leader",form("Seat an existing leader",[
        p("Choose an unassigned charter leader or team officer. This changes their roster group only."),
        field("Leader",options("leaderSeat",Object.fromEntries(ready.map(m=>[m.id,m.character])),ready[0].id)),
        field("Group of five",options("leaderGroup",Object.fromEntries(available.map(n=>[n,"Group "+n])),available[0]))],
        data=>{
          const leader=ready.find(m=>m.id===data.leaderSeat);
          if(leader&&available.includes(Number(data.leaderGroup)))write({area:"team",teamId:t.id},
            {action:"group",seatId:leader.id,revision:leader.revision,groupNumber:Number(data.leaderGroup)},"Leader seated.");
        },"Assign leader to group",false)):null;
      const composition=h("ul",{class:"rd-totals","aria-label":"Roles assigned to this roster"},
        ...Object.entries(ROLES).map(([id,label])=>h("li",null,raidRoleIcon(id),label,
          h("strong",{text:seats.filter(m=>m.role===id).length}))));
      view.replaceChildren(h("div",{class:"card-head"},h("h4",{text:v.label+" · "+seats.length+"/"+v.size+" assigned"}),
        row(link(detail.canManage?"Schedule and plan this roster":"View this schedule",divisions.length?splitUrl(t,v):goTeam(t.id)+"/calendar"),voiceLink(v))),
        facts([[v.key==="main"?"Charter leader":"Leader and officers in these groups",v.leads.join(", ")||"Unassigned"]]),composition,
        ...(assign?[assign]:[]),groupCards(v.groups,seats,awaiting,detail,held));
    }
    show(splits.find(v=>v.key===activeDivision)||splits[0]);
    return section(t.id===PRIME_CHARTER?"Division I · Mount Olympus":"Raid groups",
      p(assigned+" assigned · "+awaiting.length+" awaiting a group · "+t.reserveCount+(t.reserveCount===1?" reserve":" reserves")),
      held&&p("Only visible players are counted below. A hidden player can still hold a place."),
      splits.length>1&&h("div",{class:"btn-row rd-tabs",role:"group","aria-label":"Choose raid roster"},...tabs),view);
  }
  // .357. The browser stages one visible seat at a time. No name or seat ID
  // goes onto the drag clipboard. The server checks the actual five-player cap,
  // current membership, manager and seat revision at the existing write.
  function groupCards(numbers,seats,awaiting,detail,held) {
    const board=h("div",{class:"rd-board"}), list=h("div",{class:"rd-parties"});
    const review=h("div",{class:"rd-edit",hidden:true});
    const note=h("p",{class:"rd-note",role:"status"});
    const players=new Map(), bucket=n=>n===null?awaiting:seats.filter(m=>m.groupNumber===n);
    const canMove=member=>detail.canManage===true&&member.state==="primary"&&Number.isSafeInteger(member.revision);
    const valid=()=>main.contains(board)&&board.isConnected&&live()&&shared.view===view&&
      !busy&&!main.inert&&!main.hasAttribute("aria-busy")&&!attempts.has(operationKey);
    const name=n=>n===null?"Unassigned":"Group "+n;
    let dragged=null,editing=null,submitted=false;
    function clearReview() {
      if(editing)players.get(editing).setAttribute("aria-pressed","false");
      editing=null;review.hidden=true;review.replaceChildren();note.textContent="";
    }
    function stage(member,destination) {
      if(!valid()||submitted||!canMove(member)||!players.has(member))return;
      const current=member.groupNumber||null;
      const targets=[...numbers,null].filter(n=>n!==current&&(n===null||bucket(n).length<5));
      clearReview();
      if(!targets.length||destination!==undefined&&!targets.includes(destination)){
        note.textContent=current===destination?"Already assigned here.":"This group is full. Choose a different group.";
        return;
      }
      editing=member;
      players.get(member).setAttribute("aria-pressed","true");
      const choice=options("moveTo",Object.fromEntries(targets.map(n=>[n??"",name(n)])),destination===undefined?targets[0]??"":destination??"");
      const cancel=()=>{if(editing===member){clearReview();players.get(member).focus();}};
      const confirm=button("Confirm move",async()=>{
        const n=choice.value===""?null:Number(choice.value);
        if(!valid()||submitted||editing!==member||!review.contains(confirm)||!targets.includes(n))return;
        submitted=true;
        confirm.disabled=true;
        const target=name(n);
        await write({area:"team",teamId:detail.team.id},
          {action:"group",seatId:member.id,revision:member.revision,groupNumber:n},
          member.character+" · "+target+" saved.",
          async()=>{
            const latest=await refresh();
            if(!latest||!live()||shared.view!==view)return false;
            const saved=latest.members.find(s=>s.id===member.id&&s.state==="primary");
            if(!saved||!Number.isSafeInteger(saved.revision)||saved.revision<=member.revision||saved.groupNumber!==n){
              report("The seat changed again or is no longer visible. Check the current roster.",true);
              return false;
            }
            requestAnimationFrame(()=>{if(live()&&shared.view===view)main.querySelector(".rd-board")?.focus();});
          });
        if(main.contains(board)&&live()&&!attempts.has(operationKey)){
          clearReview();
          note.append("Check the current roster before moving another player. ",
            button("Refresh roster",()=>{if(valid())refresh();}));
        }
      },true);
      review.replaceChildren(h("strong",{text:member.character+" · "+name(current)}),
        field("Move to",choice),row(confirm,button("Cancel move",cancel)),
        p("Moving a player can hide invitations tied to their previous group. Check those dates first. This sends no invitations and leaves RSVP records unchanged."));
      review.onkeydown=e=>{if(e.key==="Escape"){e.preventDefault();cancel();}};
      review.hidden=false;
      choice.focus();
    }
    function markDrag(member) {
      dragged=member;
      for(const el of board.querySelectorAll(".rd-target"))el.classList.remove("rd-target");
      if(!member)return;
      for(const zone of board.querySelectorAll("[data-rd-group]")) {
        const n=Number(zone.dataset.rdGroup)||null;
        if(n!==(member.groupNumber||null)&&(n===null||bucket(n).length<5))zone.classList.add("rd-target");
      }
    }
    function person(m) {
      const move=canMove(m), label=m.isLeader?"Charter leader":m.isOfficer?"Team officer":"";
      const player=h(move?"button":"div",{class:"rd-person",type:move?"button":null,
        draggable:move?"true":null,"aria-pressed":move?"false":null,
        "aria-label":move?"Move "+m.character+" from "+name(m.groupNumber||null)+" · "+ROLES[m.role]+(label?" · "+label:""):null},
        raidRoleIcon(m.role),h("span",null,h("strong",{text:m.character}),h("small",{text:(ROLES[m.role]||"Unspecified")+(label?" · "+label:"")})),
        label&&h("img",{src:m.isLeader?"/static/wow/leader.png":"/static/wow/assist.png",width:16,height:16,alt:""}));
      if(move){
        players.set(m,player);
        player.addEventListener("click",()=>stage(m));
        player.addEventListener("dragstart",e=>{
          if(!valid()||submitted||!e.dataTransfer){e.preventDefault();return;}
          e.dataTransfer.effectAllowed="move";
          e.dataTransfer.setData("application/x-olympus-seat","move");
          markDrag(m);
        });
        player.addEventListener("dragend",()=>markDrag(null));
      }
      return player;
    }
    function zone(n) {
      const group=bucket(n), tray=n===null;
      const region=h("section",{class:tray?"rd-tray":"rd-party","data-rd-group":String(n||0),"aria-label":name(n)},
        h("h4",null,name(n),h("span",{text:tray?group.length:group.length+"/5"})),
        h("div",{class:"rd-slots"},...group.map(person),
          ...(tray?[]:Array.from({length:Math.max(0,5-group.length)},()=>h("span",{class:"rd-slot",text:held?"No visible player":"Empty place"})))));
      region.querySelectorAll("img").forEach(el=>{el.draggable=false;});
      if(detail.canManage){
        region.addEventListener("dragover",e=>{
          if(dragged&&valid()&&e.dataTransfer){
            e.preventDefault();e.dataTransfer.dropEffect=region.classList.contains("rd-target")?"move":"none";
          }
        });
        region.addEventListener("drop",e=>{
          if(!dragged||!valid())return;
          e.preventDefault();
          const member=dragged;
          markDrag(null);
          if(e.dataTransfer?.getData("application/x-olympus-seat")==="move")stage(member,n);
        });
      }
      return region;
    }
    board.tabIndex=-1;
    board.setAttribute("role","group");
    board.setAttribute("aria-label","Roster composition");
    if(detail.canManage){
      board.append(p("Drag a player to a group or select their name to choose a destination. Review the move before saving."),note,review,zone(null));
    }
    list.append(...numbers.map(zone));
    board.append(list);
    return board;
  }
  function rosterPanel(detail) {
    const team=detail.team, target={area:"team",teamId:team.id};
    const groups={"":"Unassigned",...Object.fromEntries(Array.from({length:8},(_,i)=>[i+1,"Group "+(i+1)]))};
    const members=detail.members.map(m=>{
      const assignment=detail.canManage && m.state==="primary" ? form("Assign "+m.character+" to a group",
        [field("Subgroup for "+m.character,options("groupNumber",groups,m.groupNumber || ""))],
        data=>write(target,{action:"group",seatId:m.id,revision:m.revision,groupNumber:data.groupNumber?Number(data.groupNumber):null},"Subgroup updated."),
        "Save group",false) : null;
      const delegate=detail.isLeader && m.id!==detail.mine?.id ? button(m.isOfficer?"Remove team officer access":"Appoint team officer",
        ()=>write(target,{action:"officer",seatId:m.id,revision:m.revision,enabled:!m.isOfficer},"Team officer access updated.")) : null;
      const removable=detail.canManage && m.id!==detail.mine?.id && m.character!==team.leader && (!m.isOfficer || detail.isLeader);
      const remove=removable ? details("Remove from team",button("Confirm removal of "+m.character,()=>write(target,{action:"remove",seatId:m.id,revision:m.revision},"Team place removed."))) : null;
      const transfer=detail.isLeader && m.id!==detail.mine?.id ? details("Transfer team leadership",button("Confirm transfer to "+m.character,()=>write(target,{action:"transfer",seatId:m.id,revision:m.revision,charterRevision:team.revision},"Team leadership transferred."))) : null;
      return h("li",null,raidRoleIcon(m.role)," ",h("strong",{text:m.character})," · "+(ROLES[m.role] || m.role)+" · "+(SEATS[m.state] || m.state),
        m.groupNumber?" · Group "+m.groupNumber:m.state==="primary"&&detail.divisions?.length?" · Awaiting group":"",
        m.isLeader?" · Charter leader":m.isOfficer?" · Team officer":"",
        (assignment||delegate||remove||transfer) && details("Manage "+m.character,h("div",{class:"stack"},assignment,delegate,remove,transfer)));
    });
    const held=(team.primaryOccupied-team.primaryCount)+(team.reserveOccupied-team.reserveCount);
    return section("Team roster", held>0&&p("A place stays reserved during a verification hold. When the member’s verification is current, their name and roster controls appear again."),
      members.length?h("ul",{class:"raid-member-list"},...members):p("There are no visible confirmed members yet."));
  }
  function reviewPanel(detail) {
    const target={area:"team",teamId:detail.team.id}, choices={offered_primary:"Offer primary place",offered_reserve:"Offer reserve place",waitlisted:"Waitlist",declined:"Decline"};
    const reviews=detail.applications.map(a=>section(a.character,
      facts([["Role",ROLES[a.role]],["Application",SEATS[a.state]||a.state],["Private message",a.note]]),
      form("Review "+a.character,[field("Decision for "+a.character,options("state",choices,a.state))],
        data=>write(target,{action:"decide",seatId:a.id,revision:a.revision,state:data.state},"Application decision saved."),"Save decision",false)));
    return section("Applications",reviews.length?reviews:p("No applications are awaiting review."));
  }
  function drawDetail(d) {
    const t=d.team, target={area:"team",teamId:t.id};
    const charter=frame(t.name,row(link("Find a team",HOME),link("Team calendar",goTeam(t.id)+"/calendar")),
      facts([["Raid leader",t.leader],["Recruitment",STATUS[t.status]],["Schedule",[timingLabel(t),t.schedule,t.timezone].filter(Boolean).join(" · ")],
        ["Roster",rosterCapacity(t)],["Roles and classes needed",t.needs],["Raiding style",t.philosophy],
        ["Loot rules and hard reserves",t.loot],["Expectations",t.expectations]]));
    const edit=d.canManage?details("Edit team charter",form("Edit charter",charterFields(t),data=>write(target,
      {action:"edit",revision:t.revision,...charterPayload(data)},"Charter updated."),"Save charter")):null;
    charter.append(details("Who handles raid disputes?", h("div", {class:"stack"},
      p("For a loot, attendance or roster decision, contact your raid leader or a team officer privately. Identify the raid, the published rule and what happened."),
      p("You can take serious misconduct, substantial guild policy violations or a documented concern about team leadership directly to High Council. Keep names and evidence in the private report."),
      link("Find High Council in the organization chart", "#/organization"))));
    if(edit) charter.append(edit);
    const board=d.canViewRoster&&divisionBoard(d);
    main.replaceChildren(charter,ownSeat(d),...(board?[board]:[]),
      ...(d.canViewRoster?[rosterPanel(d)]:[]),...(d.canManage?[reviewPanel(d)]:[]));
  }
  function drawMine(d) {
    const select=options("guid",Object.fromEntries(d.characters.map(c=>[c.guid,c.name])),d.selectedGuid);
    select.addEventListener("change",()=>{chosenGuid=select.value;refresh();});
    const cards=d.events.map(e=>section(e.title,facts([["Team",e.teamName],["Assembly",dateTime(e.startsAt-e.assemblyMinutes*60)],["Raid start",dateTime(e.startsAt)],
      ["Group",e.groupLabel || "Whole team"],["My answer",answerLabel(e.answer) || "Awaiting response",e.answer||"unknown"],["Preparation",e.preparation]])));
    const manual=area("import",d.addonImport,{readonly:true,rows:4});
    const copy=button("Copy addon schedule",async()=>{
      try { await navigator.clipboard.writeText(d.addonImport); if(live())report("Schedule copied. Open /olv raid in WoW and paste it into the import box."); }
      catch { manual.focus(); manual.select(); if(live())report("Select and copy the schedule text, then paste it into /olv raid."); }
    },true);
    const exportPanel = d.addonImport ? section("In-game reminders",p("Copy this character’s schedule into /olv raid. Reminders expire 24 hours after you copy the schedule. To keep them current, copy and import it daily and again after a change or cancellation."),
      row(copy),field("Schedule to paste in /olv raid",manual)) : null;
    main.replaceChildren(frame("My next raid",null,d.characters.length?field("Character",select):verifyNotice(),
      cards.length?h("div",{class:"stack"},...cards):p("No raids are scheduled for this character in the next seven days."),exportPanel));
  }
  const ANSWERS={confirmed:"Confirmed",tentative:"Tentative",unavailable:"Unavailable",late:"Running late",substitute:"Available as substitute"};
  const outcomes={present:"Present",late:"Late",left_early:"Left early",absent:"Absent",excused:"Excused",unknown:"Unknown"};
  const answerLabel=a=>a==="waitlisted"?"Waitlisted":ANSWERS[a];
  function eventFields(e,t) {
    return [field("Raid name",input("title",e?.title,{maxlength:200,required:true})),h("div",{class:"grid two"},
      field("Starts on", input("localStart",e?wallTime(e.startsAt,e.timezone):"",{type:"datetime-local",required:true})),
      field("Time zone for this start",input("timezone",e?.timezone||t.timezone,{maxlength:64,required:true}))),
      h("div",{class:"grid two"},field("Duration in minutes",input("durationMin",e?Math.round((e.endsAt-e.startsAt)/60):180,{type:"number",min:15,max:720,required:true})),
        field("Assemble how many minutes before?",input("assemblyMinutes",e?.assemblyMinutes ?? 15,{type:"number",min:0,max:120,required:true}))),
      field("Preparation",area("preparation",e?.preparation,{maxlength:500}))];
  }
  function eventBody(data) {
    return {title:data.title,localStart:data.localStart,timezone:data.timezone,durationMin:Number(data.durationMin),assemblyMinutes:Number(data.assemblyMinutes),preparation:data.preparation};
  }
  function responseForm(e,target,own) {
    const beforeCutoff=(e.signupClosesAt??e.startsAt)*1000>Date.now();
    const answer=options("answer",beforeCutoff?ANSWERS:{unavailable:ANSWERS.unavailable},beforeCutoff?(own?.ownRequestedAnswer??e.answer):"unavailable");
    const fields=[field("Your response",answer)];
    if(beforeCutoff&&e.seatPolicy&&own) {
      const cls=options("playerClass",{"":"Keep current class",...Object.fromEntries(Object.keys(applicationSpecs).map(k=>[k,k[0].toUpperCase()+k.slice(1)]))},own.ownClass??"");
      const spec=options("spec",{},null);
      const refreshSpecs=()=>{spec.replaceChildren(h("option",{value:"",text:"No specialization"}),...(applicationSpecs[cls.value]??[]).map(s=>
        h("option",{value:s.key,text:s.label,selected:cls.value===own.ownClass&&s.key===own.ownSpec})));spec.disabled=!cls.value;};
      cls.addEventListener("change",refreshSpecs);refreshSpecs();
      const prefs=h("fieldset",{class:"stack"},h("legend",{text:"Signup preferences"}),field("Class",cls),field("Specialization",spec),
        own.role==="flex"&&field("Role for this flexible seat",options("flexRole",{"":"Keep current role",tank:"Tank",healer:"Healer",damage:"Damage"},own.ownRaidRole??"")));
      const toggle=()=>{prefs.disabled=answer.value==="unavailable";};answer.addEventListener("change",toggle);toggle();fields.push(prefs);
    }
    return form("RSVP for "+e.title,fields,data=>write(target,{action:"rsvp",eventId:e.eventId,revision:e.revision,startsAt:e.startsAt,rsvpRevision:e.rsvpRevision||0,answer:data.answer,
      ...(data.playerClass?{playerClass:data.playerClass,...(data.spec?{spec:data.spec}:{})}:{}),...(data.flexRole?{flexRole:data.flexRole}:{})},"Your response is saved."),"Save response",false);
  }
  function describeSeatLimits(raw) {
    if(!raw)return null;
    try {
      const {slot,version,limits}=JSON.parse(raw);
      if(!["progression","farm","pickup"].includes(slot)||!Number.isSafeInteger(version)||version<1||!Array.isArray(limits)||limits.length>25)throw Error();
      const ceiling=limits.map(({kind,key,max})=>{
        if(!["class","spec","role"].includes(kind)||typeof key!=="string"||!/^[a-z-]+(?:\/[a-z-]+)?$/.test(key)||
          !Number.isInteger(max)||max<0||max>100)throw Error();
        return key.replace("/"," / ")+" ≤ "+max;
      });
      return slot+" v"+version+" · "+(ceiling.length?ceiling.join(", "):"Event capacity only");
    }catch{return "Seat limits unavailable";}
  }
  function calendarEvent(e,t,target,attendanceEnabled,own) {
    const href=goTeam(t.id)+"/calendar/"+encodeURIComponent(e.eventId);
    return section(e.title,facts([["Status",e.status==="cancelled"?"Cancelled":"Scheduled"],["When",dateTime(e.startsAt)],["Ends",dateTime(e.endsAt)],
      ["Signup deadline",dateTime(e.signupClosesAt??e.startsAt)],["Assembly",dateTime(e.startsAt-e.assemblyMinutes*60)],["Roster",e.groupLabel || "Whole team"],["Your answer",answerLabel(e.answer),e.answer],
      ["Player capacity",e.capacity],["Automatic seat limits",describeSeatLimits(e.seatPolicy)],["Preparation",e.preparation],["Published loot rules",e.loot],["Published expectations",e.expectations]]),
      own?.attendance&&attendanceEnabled?h("p",{class:"rp-response","data-answer":own.attendance,text:"Your recorded attendance: "+(own.attendanceLabel??outcomes[own.attendance]??own.attendance)}):null,
      e.canRespond && e.status!=="cancelled" ? responseForm(e,target,own):null,
      e.canManage && e.status==="scheduled" && e.startsAt*1000>Date.now() ? details("Set signup deadline",form("Set signup deadline for "+e.title,
        [field("Minutes before the raid",input("minutes",Math.max(0,Math.round((e.startsAt-(e.signupClosesAt??e.startsAt))/60)),{type:"number",min:0,max:43200,step:1,required:true}),"Use 0 to close signups at the start. An invitee can still withdraw before the raid.")],
        data=>write(target,{action:"deadline",eventId:e.eventId,revision:e.revision,startsAt:e.startsAt,minutes:Number(data.minutes)},"Signup deadline saved."),"Save deadline",false)):null,
      !parts[2]||splitKey?link(e.canManage?(attendanceEnabled?"Review attendance and responses":"Review responses"):"View raid details",href):null,
      e.canManage && e.status!=="cancelled" && e.startsAt*1000>Date.now()?details("Edit this occurrence",form("Edit "+e.title,eventFields(e,t),
        data=>write(target,{...eventBody(data),action:"edit",eventId:e.eventId,revision:e.revision},"Occurrence updated."),"Save changes")):null,
      e.canManage && e.status!=="cancelled" && e.startsAt*1000>Date.now()?details("Cancel this occurrence",button("Confirm cancellation",()=>write(target,
        {action:"cancel",eventId:e.eventId,revision:e.revision},"Occurrence cancelled."))):null);
  }
  function drawCalendar(d,calendar) {
    const t=d.team, target={area:"calendar",teamId:t.id}, eventId=splitKey?null:parts[2];
    const splits=d.canViewRoster?d.divisions||[]:[],split=splits.find(v=>v.key===splitKey);
    if(splitKey&&!split){
      main.replaceChildren(frame(t.name,link("Team charter",goTeam(t.id)),p("Open the current team roster to check your assigned groups.")));
      return;
    }
    const byId=eventId?calendar.events.filter(e=>e.eventId===eventId):calendar.events;
    const opId=requestId();
    const capacity=input("capacity",split?.size??40,{type:"number",min:1,max:100,step:1,required:true});
    const audience=options("audience",{all:"Whole team",...Object.fromEntries(splits.map(v=>[v.key,v.label])),selected:"Selected groups"},"all");
    const customGroups=h("fieldset", {class:"stack"},h("legend",{text:"Groups for a selected-group raid"}),
      h("div",{class:"btn-row"},...Array.from({length:8},(_,i)=>field("Group "+(i+1),input("groups",i+1,{type:"checkbox"})))));
    audience.addEventListener("change",()=>{
      const preset=splits.find(v=>v.key===audience.value);
      customGroups.hidden=customGroups.disabled=!!preset;
      capacity.value=String(preset?.size??40);
    });
    const create=d.canManage&&!eventId&&(!split||split.seatIds.length>0)&&t.status!=="inactive" ? details("Schedule a raid",form("Schedule a team raid",[...eventFields(null,t),
      ...(split?[p("Invites go to assigned players in groups "+split.groups.join(", ")+". Capacity is "+split.size+".")]:
        [h("div",{class:"grid two"},field("Player capacity",capacity),field("Invite roster",audience)),customGroups]),
      field("Weekly occurrences",input("occurrences",1,{type:"number",min:1,max:8,required:true}),"Choose 1 for a single raid. Each occurrence can be changed separately."),
      details("Automatic seats and waitlist",h("div",{class:"stack"},
        field("Team seat template",options("seatSlot",{"":"No automatic seat limits",progression:"Progression",farm:"Farm",pickup:"Pickup"},"")),
        field("Seat limits",area("seatRules","",{maxlength:900}),"Use capacity only, reuse a saved template, or enter limits such as role/healer=2 and priest/holy=1 on separate lines.")))],
      (data,f)=>{
        const preset=split||splits.find(v=>v.key===data.audience);
        if(preset&&!preset.seatIds.length)return report("Assign a primary player to one of these groups in Team roster first.",true);
        const groups=preset?.groups??new FormData(f).getAll("groups").map(Number);
        if(data.audience==="selected" && !groups.length) return report("Choose at least one group to invite.",true);
        if(data.audience==="all" && groups.length) return report("Choose Selected groups to invite only the checked groups.",true);
        const rules=data.seatRules?.trim()??"";
        if(!data.seatSlot&&rules)return report("Choose a team seat template for these limits.",true);
        write(target,{...eventBody(data),action:"schedule",opId,teamRevision:t.revision,capacity:split?.size??Number(data.capacity),groups,occurrences:Number(data.occurrences),
          ...(data.seatSlot?{seatSlot:data.seatSlot,seatRules:rules||"capacity only"}:{})},"Raid schedule saved.");
      },"Schedule raid")):null;
    const attendanceEnabled=calendar.attendanceEnabled===true;
    const attendance=eventId && byId[0]?.canManage && calendar.roster ? section(attendanceEnabled?"Responses and attendance":"Responses",
      calendar.roster.length ? calendar.roster.map(a=>{
        const ev=byId[0];
        const observed=Object.fromEntries(Object.keys(outcomes).map((key,n)=>[key,ev.attendanceLabels?.[n]??outcomes[key]]));
        const waiting=a.answer==="waitlisted";
        const decide=ev.seatPolicy&&ev.status==="scheduled"&&ev.startsAt*1000>Date.now()&&a.requestedSeat===1 &&
          Number.isInteger(a.signupRevision)&&Number.isInteger(a.decisionRevision);
        const info=facts([["Raid role",ROLES[a.role]],["Group",a.groupNumber],
          ["Response",answerLabel(a.answer)||"Awaiting response",a.answer||"unknown"],
          ["Attendance",attendanceEnabled && a.attendance && (a.attendanceLabel??observed[a.attendanceReason??a.attendance]),a.attendance]]);
        return section(a.name,info,
          decide && button(waiting?"Confirm seat for "+a.name:"Move "+a.name+" to waitlist",()=>write(target,{action:"decideSeat",eventId,revision:ev.revision,startsAt:ev.startsAt,
            seatId:a.seatId,signupRevision:a.signupRevision,decisionRevision:a.decisionRevision,decision:waiting?"accepted":"bench"},waiting?"Seat confirmed.":"Member moved to the waitlist.")),
          attendanceEnabled && ev.status==="scheduled" && ev.startsAt*1000<=Date.now() && form("Record attendance for "+a.name,[field("Attendance",options("state",observed,a.attendanceReason||a.attendance||"unknown"))],
          data=>write(target,{action:"attendance",eventId,revision:ev.revision,startsAt:ev.startsAt,seatId:a.seatId,state:data.state,attendanceRevision:a.attendanceRevision || 0},"Attendance saved."),"Save attendance",false));
      }):p("Nobody is assigned to this occurrence.")):null;
    const own=eventId?calendar.roster?.find(r=>r.ownSeat===1):null;
    const transferTools=eventId&&byId[0]?.canManage?h("div",{class:"stack"}):null;
    const nav=splits.length?h("nav",{class:"btn-row","aria-label":"Roster calendars"},...splits.map(v=>
      h("a",{class:"btn small"+(v===split?" primary":""),href:splitUrl(t,v),"aria-current":v===split?"page":null,text:v.label}))):null;
    const info=split?facts([["Roster",split.label+" · groups "+split.groups.join(", ")],
      [split.key==="main"?"Charter leader":"Leader and officers in these groups",split.leads.join(", ")||"Unassigned"],
      ["Assigned players",d.members.filter(m=>split.seatIds.includes(m.id)).map(s=>s.character).join(", ")||"Unassigned"]]):null;
    main.replaceChildren(frame(t.name+" · Calendar",row(link("Team charter",goTeam(t.id)),(eventId||split)&&link("All occurrences",goTeam(t.id)+"/calendar"),voiceLink(split)),
      nav,info,split&&d.canManage&&!split.seatIds.length&&p("Assign players to these groups in Team roster before scheduling a raid."),
      create,byId.length?h("div",{class:"stack mt"},...byId.map(e=>calendarEvent(e,t,target,attendanceEnabled,own))):p(eventId?"This occurrence is unavailable.":"No raids are visible on this schedule."),attendance,transferTools,
      row(calendarAfter && button("First page",()=>{calendarAfter="";refresh();}),calendar.next && button("Next page",()=>{calendarAfter=calendar.next;refresh();}))));
    if(transferTools){
      const current=()=>live()&&main.contains(transferTools);
      import("/static/raid-planner-tools340.js").then(({mountRaidPlannerTools340})=>{
        if(current())return mountRaidPlannerTools340(transferTools,{api,live:current,eventId,scope:"team",canManage:true,attendanceEnabled:attendanceEnabled&&byId[0].startsAt*1000<=Date.now()});
      }).catch(()=>{if(current())transferTools.replaceChildren(p("Raid exports are unavailable. Reopen this occurrence to try again."));});
    }
  }
  refresh = async function(manualAccessCheck = false) {
    const seq=++generation;
    if(!live())return;
    main.setAttribute("aria-busy","true");
    try {
      let data;
      if(tab==="schedule") {
        data=await read(API+"/my-next-raid"+(chosenGuid?"?guid="+encodeURIComponent(chosenGuid):""));
        if(!live() || seq!==generation)return;
        drawMine(data);
      } else if(teamRoute) {
        const id=encodeURIComponent(tab),calendar=parts[1]==="calendar";
        const query=new URLSearchParams();
        if(splitKey)query.set("division",splitKey);
        else if(parts[2])query.set("eventId",parts[2]);
        if(calendarAfter&&!query.has("eventId"))query.set("after",calendarAfter);
        const suffix=query.size?"?"+query:"";
        const voice=id===PRIME_CHARTER&&(!calendar||splitKey)?"?voice=1":"";
        const [detail,eventData]=await Promise.all([read(API+"/"+id+voice),calendar?read(API+"/"+id+"/calendar"+suffix):null]);
        if(!live() || seq!==generation)return;
        if(calendar)drawCalendar(detail,eventData);else drawDetail(detail);
        data=calendar?eventData:detail;
      } else {
        if (tab === "new" && seq === 1 && !attempts.has(operationKey)) data = await readInitialCharter(seq);
        else if (tab === "new" && manualAccessCheck) data = await readCharterAccess("manual_retry");
        else data = await read(directoryPath());
        if(!live() || seq!==generation)return;
        if(tab==="new")drawCreate(data);else if(tab==="profile")drawProfile(data);else drawDirectory(data);
      }
      // A successful read resolves an access warning. A pending save still needs its own receipt.
      if(showingAccessWarning)report("");
      return data;
    } catch(e) {
      if(live() && seq===generation) {
        if(e?.status===403 || e?.status===503) await refreshAccess(e);
        if(live() && seq===generation) main.replaceChildren(frame("Raid teams",null,p(errors(e,"Raid teams could not be loaded.")),row(checkAccessButton(),link("Find a team",HOME))));
      }
    } finally {if(live() && seq===generation)main.removeAttribute("aria-busy");}
  };
  await refresh();
  if(live() && attempts.has(operationKey)) {
    main.inert=true;
    const attempt=attempts.get(operationKey);
    if(attempt.sending)report("Waiting for the original save response…");
    else controlsFor(attempt,"The original save result is unconfirmed. Check the current record or retry the same request.");
  }
}
