// One scoped read per view. Never aggregate by display name or store private records in the browser.
const labels = { present:"Present", no_show:"No-show", absent:"Absent", excused:"Excused", unknown:"Unknown", open:"Unrecorded" };
const fold = text => text.normalize("NFKD").replace(/\p{M}/gu,"").toLowerCase();
const invalid = () => { throw Error("The attendance list changed or was incomplete. Refresh to get a complete overview."); };
const group = (name, at = 0) => ({
  name, at, rows:[], counts:{ present:0, no_show:0, absent:0, excused:0, unknown:0, open:0 }
});

async function readHistory(api, live) {
  const players = new Map(), raids = new Map(), cursors = new Set();
  let cursor = null, present = 0, noShows = 0, practice;
  do {
    const url = "/api/community/attendance/overview" + (cursor ? "?cursor=" + encodeURIComponent(cursor) : "");
    const page = await api("GET",url,undefined,{live});
    if (!live()) return;
    if (!Array.isArray(page?.raids) || !Array.isArray(page.entries)) invalid();
    // Practice is an owner-only display sample, never an attendance record.
    if (!cursor) practice = page.practice;
    else if (!page.practice) practice = undefined;
    for (const {id,title,startsAt} of page.raids) {
      const at = Math.floor(Date.parse(startsAt) / 1000);
      if (!id || typeof title !== "string" || !Number.isFinite(at)) invalid();
      const previous = raids.get(id);
      if (previous && (previous.name !== title || previous.at !== at)) invalid();
      if (!previous) raids.set(id,{...group(title,at),id,refs:new Set()});
    }
    for (const {eventId,ref,displayName,state,noShow} of page.entries) {
      const raid = raids.get(eventId);
      if (!raid || typeof ref !== "string" || !ref || raid.refs.has(ref) || typeof displayName !== "string" ||
          typeof noShow !== "boolean" || (noShow && state !== "absent") ||
          ![null,"present","absent","excused","unknown"].includes(state)) invalid();
      raid.refs.add(ref);
      const player = players.get(ref) || group(displayName);
      players.set(ref,player);
      const mark = noShow ? "no_show" : state ?? "open";
      player.at = Math.max(player.at,raid.at);
      player.rows.push({raid,mark});
      raid.rows.push({player,mark});
      player.counts[mark]++;
      raid.counts[mark]++;
      if (mark === "present") present++;
      if (mark === "no_show") noShows++;
    }
    cursor = page.nextCursor;
    if (cursor !== null) {
      if (typeof cursor !== "string" || !cursor || cursors.has(cursor)) invalid();
      cursors.add(cursor);
    }
  } while (cursor);
  return {people:[...players.values()], dates:[...raids.values()], present, noShows, practice};
}

export async function mountAttendance399(host,{h,api,live,eventHref,fmtShort,serverLabel394}) {
  const data = await readHistory(api,live);
  if (!data || !live()) return;
  const {people,dates,present,noShows} = data;
  const repeat = player => player.counts.no_show >= 2;
  const byName = (a,b) => a.name.localeCompare(b.name);
  const byRecent = (a,b) => b.at - a.at || byName(a,b);
  for (const p of people) p.rows.sort((a,b) => byRecent(a.raid,b.raid));
  for (const r of dates) r.rows.sort((a,b) => byName(a.player,b.player));
  const metric = (title,count) => h("div",null,title,h("strong",{text:count}));
  const stats = h("div",{class:"rp-stats"},
    metric("Completed raids",dates.length),metric("Raiders",people.length),metric("Attendances",present),
    metric("No-shows",noShows),metric("Raiders with 2+",people.filter(repeat).length));
  const info = h("p",{class:"muted small",text:"Private to leaders with access to these completed guild raids. Records normally expire 30 days after each raid. Two recorded no-shows flag a raider for review. Other absences and missing records never count. Leaders still choose seats."});
  if (!dates.length) {
    host.replaceChildren(info,h("p",{text:"No completed raids are available to review."}));
    return data.practice;
  }
  const choose = (label,options) => h("select",{"aria-label":label},options.map(([value,text])=>h("option",{value,text})));
  const view = choose("Group attendance by",[["player","Raider"],["raid","Raid date"]]);
  const filter = choose("Filter raid history",[["all","All records"],["repeat","Repeat no-shows (2+)"],
    ["no_show","Any no-show"],["open","Unrecorded"],["present","Present"],["absent","Absent"],["excused","Excused"],["unknown","Unknown"]]);
  const order = choose("Sort raid history",[["missed","Most no-shows"],["recent","Latest raid"],["present","Most attended"],["name","Name A–Z"]]);
  const search = h("input",{type:"search",autocomplete:"off",maxlength:100,placeholder:"Raider or raid title","aria-label":"Search raid history"});
  const reset = h("button",{type:"button",text:"Reset filters",onclick:()=>{
    search.value = ""; filter.value = "all"; order.value = "missed"; draw(); search.focus();
  }});
  const field = (label,el) => h("label",null,h("span",{text:label}),el);
  const tools = h("div",{class:"rp-roster"},field("Search",search),field("Group by",view),field("Show",filter),field("Sort",order),reset);
  const results = h("div",{class:"history399-list"}), status = h("p",{class:"small muted",role:"status"});
  const badge = (key,text) => h("span",{class:"rp-response","data-answer":key==="no_show"?"absent":key,text});
  const openDate = raid => h("a",{href:eventHref(raid.id)+"/attendance",text:raid.name});
  const title = player => h("span",null,h("strong",{text:player.name}),repeat(player) && h("span",{class:"repeat399",text:"Repeat no-show"}));
  const counts = g => Object.entries(g.counts).filter(([,n])=>n>0).map(([k,n])=>badge(k,n+" "+labels[k].toLowerCase()+(k==="no_show"&&n>1?"s":"")));
  function summary(g, byRaid) {
    const head = h("summary",null,
      h("span",null,byRaid ? h("strong",{text:g.name}) : title(g),
        h("small",{text:byRaid ? serverLabel394(g.at) : "Last raid · "+fmtShort(g.at)})),
      h("span",{class:"history399-counts"},counts(g)));
    const block = h("details",null,head);
    block.addEventListener("toggle",()=>{
      if (!live() || !block.open || block.childElementCount>1) return;
      if (byRaid) block.append(h("a",{class:"btn small",href:eventHref(g.id)+"/attendance",text:"Review attendance"}));
      block.append(h("ul",null,g.rows.map(({raid,player,mark})=>h("li",null,
        byRaid ? title(player) : h("span",null,openDate(raid),h("small",{text:serverLabel394(raid.at)})),
        badge(mark,labels[mark])))));
      if (!g.rows.length) block.append(h("p",{class:"muted small",text:"No eligible attendance records."}));
    });
    return block;
  }
  let list = [], shown = 0;
  const more = h("button",{class:"btn small",type:"button",text:"Show more",onclick:()=>append(true)});
  function append(focus) {
    const page = list.slice(shown,shown+25).map(g=>summary(g,view.value==="raid"));
    results.append(...page);
    shown += page.length;
    more.hidden = shown >= list.length;
    status.textContent = list.length ? `${shown} of ${list.length} ${view.value==="raid"?"raid dates":"raiders"} · Expand a row for its full history.` :
      "No matching records. Try another filter.";
    if (focus) page[0]?.querySelector("summary").focus();
  }
  function draw() {
    if (!live()) return;
    const byRaid = view.value === "raid", term = fold(search.value.trim()), key = filter.value;
    list = (byRaid ? dates : people).filter(g => {
      const matches = key==="all" || (key==="repeat" ? byRaid ? g.rows.some(row=>repeat(row.player)) : repeat(g) : g.counts[key]>0);
      return matches && (!term || fold(g.name).includes(term) || g.rows.some(row=>fold((row.player || row.raid).name).includes(term)));
    });
    list.sort(order.value==="name" ? byName : order.value==="recent" ? byRecent :
      (a,b) => (order.value==="present" ? b.counts.present-a.counts.present : b.counts.no_show-a.counts.no_show) || byRecent(a,b));
    shown = 0;
    results.replaceChildren();
    append(false);
  }
  for (const control of [view,filter,order]) control.addEventListener("change",draw);
  search.addEventListener("input",draw);
  host.replaceChildren(info,stats,tools,status,results,more);
  draw();
  return data.practice;
}
