import {mountPrivateTools341} from "./raid-utilities341.js";
const endpoint = "/api/community/raid-planner/tools";
const eventIdPattern = /^[A-Za-z0-9_-]{22}$/;
const date = seconds => new Date(seconds * 1000).toLocaleString(undefined, {dateStyle:"medium", timeStyle:"short"});

/** Mount either the member's planning tools or the exports for one selected occurrence. */
export function mountRaidPlannerTools340(container, options) {
  const {api, live = () => true, eventId, scope, canManage, attendanceEnabled} = options;
  const doc = container.ownerDocument;
  const make = (tag, text) => {
    const element = doc.createElement(tag);
    if (text !== undefined) element.textContent = text;
    return element;
  };
  const link = (label, href, download = false) => {
    const a = make("a", label);
    a.href = href;
    if (download) {
      a.setAttribute("download", "");
      a.className = "btn small";
    }
    return a;
  };
  if (eventId !== undefined) {
    if (!canManage || !eventIdPattern.test(eventId) || !["team", "guild"].includes(scope)) return;
    const files = make("div");
    files.className = "btn-row";
    const rosterURL = endpoint + "?" + new URLSearchParams({view:"roster", scope, event:eventId});
    files.append(link("Download roster CSV", rosterURL + "&format=roster", true));
    if (attendanceEnabled) files.append(link("Download attendance CSV", rosterURL + "&format=attendance", true));
    container.append(files);
    return;
  }

  const displays = {
    polls(area, data) {
      for (const poll of data.polls) {
        area.append(make("h4", poll.name));
        if (!poll.options) {
          area.append(make("p", poll.status === "none" ? "No current poll." : "Current results are unavailable."));
          continue;
        }
        area.append(make("p", poll.status === "closed" ? "Voting has closed. Final results are pending." :
          poll.status === "finished" ? "Voting has closed." : "Voting is open."));
        const list = make("ul");
        for (const option of poll.options) {
          const count = option.votes === null ? "Vote count unavailable" : option.votes + (option.votes === 1 ? " vote" : " votes");
          list.append(make("li", date(option.startsAt) + " · " + count));
        }
        area.append(list);
      }
    },
    conflicts(area, data) {
      const summary = data.total === 0 ? "No overlapping commitments found." : data.total + (data.total === 1 ? " overlap found." : " overlaps found.");
      area.append(make("p", summary + " Checked " + data.checked + " bookings in the next " + data.days + " days, including team assembly time."));
      if (data.truncated) area.append(make("p", "Only the first " + data.checked + " bookings were checked."));
      if (data.conflicts.length) {
        const list = make("ol");
        for (const overlap of data.conflicts) list.append(make("li", date(overlap.begins) + " · " + overlap.first + " / " + overlap.second));
        area.append(list);
        if (data.total > data.conflicts.length) area.append(make("p", "Showing the first " + data.conflicts.length + " overlaps."));
      }
    },
    preparation(area, data) {
      const label = make("label", "Search preparation items ");
      const input = make("input");
      input.type = "search";
      label.append(input);
      const items = make("ul");
      const count = make("p");
      count.setAttribute("aria-live", "polite");
      const filter = () => {
        const query = input.value.trim().toLocaleLowerCase();
        const matches = data.items.filter(x => (x.name + " " + x.effect).toLocaleLowerCase().includes(query));
        count.textContent = matches.length + " of " + data.items.length + " guide entries";
        items.replaceChildren(...matches.map(x => {
          const item = make("li");
          item.append(make("strong", x.name), doc.createTextNode(" · " + x.effect + " (evidence grade " + x.grade + ")"));
          return item;
        }));
      };
      input.addEventListener("input", filter);
      area.append(label, count, items, link("Buffs and consumables guide", "#/guides/tools/buffs"),
        doc.createTextNode(" · "), link("Raid attunement guides", "#/guides/tools/attunements"));
      filter();
    }
  };
  function panel(title, view, initialLabel) {
    const section = make("section");
    const button = make("button", initialLabel);
    button.className = "btn small";
    button.type = "button";
    const result = make("div");
    result.setAttribute("aria-live", "polite");
    section.append(make("h3", title), button, result);
    button.addEventListener("click", async () => {
      if (!live() || button.disabled) return;
      button.disabled = true;
      result.setAttribute("aria-busy", "true");
      result.replaceChildren(make("p", "Loading…"));
      try {
        const response = await api("GET", endpoint + "?view=" + view, undefined, {live});
        if (!live()) return;
        result.replaceChildren();
        displays[view](result, response);
        button.textContent = "Refresh";
      } catch (error) {
        if (!live()) return;
        result.replaceChildren(make("p", error?.data?.message || "This information is unavailable. Try again."));
        button.textContent = "Try again";
      } finally {
        button.disabled = false;
        result.removeAttribute("aria-busy");
      }
    });
    container.append(section);
  }
  panel("Raid availability polls", "polls", "Show poll results");
  panel("My schedule conflicts", "conflicts", "Check for overlaps");
  const calendar = make("section");
  const alerts = make("select"), label = make("label","Remind me before each raid ");
  for (const [option, caption] of [["calendar","No alerts"],["day","1 day"],["hour","1 hour"],["early","15 minutes"],["both","1 day, 1 hour and 15 minutes"]]) {
    const item=make("option",caption);
    item.value=option;
    alerts.append(item);
  }
  label.append(alerts);
  const download=link("Download the next seven days (.ics)", endpoint + "?view=calendar", true);
  alerts.addEventListener("change",()=>{download.href=endpoint+"?view=calendar&alerts="+encodeURIComponent(alerts.value);});
  calendar.append(make("h3", "My calendar"),label,make("p","Import the file into your calendar app. Alerts depend on its settings. Download again after schedule changes."),download);
  container.append(calendar);
  mountPrivateTools341(container, make, live);
  panel("Raid preparation", "preparation", "Browse preparation items");
}
