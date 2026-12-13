// The shared event list supplies the calendar. Private charter occurrences keep their own audience.
const forever = "1578862258392408185";
const signups = "https://discord.com/channels/" + forever + "/1578862259348832438";
const announcements = "https://discord.com/channels/" + forever + "/1578863624179548270";
const raidHelper = "https://raid-helper.dev/calendar/" + forever;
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
  if (!options.eventId || options.canManage) section(options.eventId ? "Roster and attendance downloads" : "Availability and raid preparation",
    async () => (await import("/static/raid-planner-tools340.js")).mountRaidPlannerTools340);
}

export async function renderRaidPlanner(body, options) {
  const { h, api, live, eventCard, readFailureLine } = options;
  const now = new Date(), today = key(now);
  let month = monthStart(now), selected = "", filter = "all", generation = 0, events = [];
  const title = h("h3"), grid = h("div", { class: "planner-days", role: "group", "aria-label": "Filter agenda by day" });
  const status = h("p", { role: "status", class: "muted small" }), agenda = h("div", { class: "stack" }), heading = h("h3");
  const button = (label, click) => h("button", { class: "btn small", type: "button", text: label, onclick: click });
  const link = (label, href, external = false) => h("a", { class: "btn small", text: label, href, ...(external ? { target: "_blank", rel: "noopener noreferrer" } : {}) });
  let createRaid = null;
  const schedule = button("Schedule a raid", () => { if (live() && createRaid) createRaid(); });
  schedule.hidden = true;
  const allDays = button("Show full month", () => { selected = ""; draw(); });
  const filters = h("select", { "aria-label": "Filter raid agenda" },
    [["all","All events"],["mine","My signups"],["open","Open roster places"],["past","Past events"]].map(([value,text]) => h("option",{value,text})));
  filters.addEventListener("change", () => { filter = filters.value; draw(); });
  const actionRow = h("nav", { class: "btn-row", "aria-label": "Raid destinations" }, schedule,
    options.canUseTools && link("Raid teams", "#/community/raid-teams"),
    options.canUseTools && link("Mount Olympus rosters", "#/community/raid-teams/b2c1d187-bfaf-46ae-88c7-c8c78b7ac4b5"),
    link("Forever #raid-signups", signups, true), link("Forever #raid-announcements", announcements, true));
  const otherCalendar = link("Forever Raid-Helper calendar", raidHelper, true);
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  body.append(h("section", { class: "frame raid-planner-intro" }, h("h2",{text:"Olympus Forever raid planner"}),
    h("p",{text:"Open an Olympus event to sign up, review the roster or manage it as the organizer. Check the original signup before responding to a paired event."}), actionRow),
    h("section", { class: "frame planner-month" }, h("div",{class:"planner-month-nav"}, title,
      h("div",{class:"btn-row"}, button("Previous month",()=>move(-1)),button("This month",()=>{month=monthStart(new Date());loadMonth();}),button("Next month",()=>move(1)))),
      h("div",{class:"planner-weekdays","aria-hidden":"true"},["Mon","Tue","Wed","Thu","Fri","Sat","Sun"].map(text=>h("span",{text}))),
      grid, h("p",{class:"muted small",text:"Times shown in " + (zone || "your local time zone") + "."})),
    h("section",{class:"frame"},h("div",{class:"planner-month-nav"},heading,h("div",{class:"btn-row"},filters,allDays)),status,agenda));
  if (options.canUseTools) plannerSections(body, { ...options, onCalendarMode(mode) {
    if (mode === "open" || mode === "finish") actionRow.appendChild(otherCalendar);
    else otherCalendar.remove();
  }, onCreateReady(open) {
    if (!live()) return;
    createRaid = typeof open === "function" ? open : null;
    schedule.hidden = !createRaid;
  } });

  function move(by) { month = monthStart(month, by); loadMonth(); }
  function draw() {
    if (!live()) return;
    const at = Date.now(), matches = events.filter(e => {
      if (filter === "mine") return !!e.mine && e.mine.status !== "no";
      if (filter === "open") return e.status === "scheduled" && Date.parse(e.signupClosesAt) > at &&
        (e.capacity === null || e.counts.accepted < e.capacity);
      if (filter === "past") return Date.parse(e.startsAt) + e.durationMin * 60000 <= at;
      return true;
    });
    // An overnight raid appears on each local day it overlaps.
    const byDay = new Map(), first = monthStart(month), end = monthStart(month,1);
    for (let date = new Date(first); date < end; date.setDate(date.getDate()+1)) {
      const next = new Date(date); next.setDate(next.getDate()+1);
      byDay.set(key(date), matches.filter(e => {
        const start = Date.parse(e.startsAt);
        return start < next && start + e.durationMin * 60000 > date;
      }));
    }
    grid.replaceChildren();
    for(let pad = 0; pad < (first.getDay()+6)%7; pad++) grid.appendChild(h("span",{"aria-hidden":"true"}));
    for (let date = new Date(first); date < end; date.setDate(date.getDate()+1)) {
      const day = key(date), count = byDay.get(day).length, label = dayName(date);
      grid.appendChild(h("button",{type:"button",class:"planner-day"+(day===today?" is-today":""),
        "aria-label":label+", "+count+(count===1?" event":" events"),"aria-pressed":String(day===selected),
        onclick:()=>{ selected=selected===day?"":day; draw(); grid.querySelector('[data-date="'+day+'"]')?.focus(); }, "data-date":day},
        h("span",{text:String(date.getDate())}), count ? h("small",{text:String(count),"aria-hidden":"true"}) : null));
    }
    const rows = selected ? byDay.get(selected) || [] : matches;
    heading.textContent = selected ? dayName(new Date(selected+"T12:00:00")) : "Month agenda";
    allDays.hidden = !selected;
    status.textContent = rows.length ? rows.length+(rows.length===1?" event":" events") : "No events match this view.";
    agenda.replaceChildren(...rows.map(e=>eventCard(e,true)));
  }
  async function loadMonth() {
    const token = ++generation, current = () => token === generation && live();
    selected=""; events=[]; title.textContent=monthName(month); heading.textContent="Month agenda";
    allDays.hidden=true; filters.disabled=true; grid.replaceChildren(); agenda.replaceChildren();
    status.textContent="Loading events…";
    const bounds = new URLSearchParams({from:month.toISOString(), to:monthStart(month,1).toISOString()});
    try {
      const rows = [], ids = new Set(), seen = new Set();
      let query = bounds, cursor;
      do {
        const data = await api("GET","/api/community/events?"+query,undefined,{live:current});
        if (!current()) return;
        if (!Array.isArray(data.events)) throw Error("Unreadable calendar");
        for (const event of data.events) {
          if (!event || typeof event.id !== "string" || !event.id || ids.has(event.id)) throw Error("Inconsistent calendar page");
          ids.add(event.id);
          rows.push(event);
        }
        cursor = data.nextCursor;
        if (cursor !== null && (typeof cursor !== "string" || !cursor || seen.has(cursor))) throw Error("Invalid calendar cursor");
        if (cursor) { seen.add(cursor); query = new URLSearchParams({cursor}); }
      } while (cursor);
      events=rows; filters.disabled=false; draw();
    } catch(err) {
      if (current()) readFailureLine(status,err,"This month’s events could not be read.",loadMonth);
    }
  }
  await loadMonth();
}
