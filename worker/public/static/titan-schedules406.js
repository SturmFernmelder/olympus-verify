import {weekMonday, weekShift, weeklyIntervals402} from "./weekly-time394.js";
import {holidays404, hours404} from "./titan-week402.js";

const server = "America/Chicago";
const dates = new Intl.DateTimeFormat("en-US", {timeZone:"UTC", month:"short", day:"numeric", year:"numeric"});
const central = new Intl.DateTimeFormat("en-US", {
  timeZone:server, weekday:"short", month:"short", day:"numeric", hour:"numeric", minute:"2-digit", timeZoneName:"short"
});
const days = ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"];
const localHour = n => n === 24 ? "midnight" : (n % 12 || 12) + (n < 12 ? " am" : " pm");

// Use the next ordinary planner week for a repeatable comparison. A dated
// holiday response never replaces the applicant's recurring choices here.
export function usualMonday406(now) {
  let monday = weekShift(weekMonday(server, now), 1);
  while (holidays404.some(w => w.monday === monday)) monday = weekShift(monday, 1);
  return monday;
}

function centralTime(seconds) {
  const p = Object.fromEntries(central.formatToParts(seconds * 1000).map(x => [x.type,x.value]));
  return {date:p.weekday + " " + p.month + " " + p.day, zone:p.timeZoneName,
    time:p.hour + (p.minute === "00" ? "" : ":" + p.minute) + " " + p.dayPeriod.toLowerCase()};
}

function serverRange({start,end}) {
  const a = centralTime(start), b = centralTime(end);
  return a.date + " · " + a.time + (a.zone === b.zone ? "" : " " + a.zone) + " – " +
    (a.date === b.date ? "" : b.date + " · ") + b.time + " " + b.zone;
}

// Render the original local boxes, even if the Chicago date falls outside
// the selected week. A repeated local hour covers both real instants.
function daySlots(h, mask, cells, day) {
  const slots = [];
  for (let i = day * 24; i < (day + 1) * 24; i++) {
    if (mask[i] !== "1") continue;
    const first = i;
    while (i % 24 !== 23 && mask[i + 1] === "1") i++;
    const wall = localHour(first % 24) + " – " + localHour(i % 24 + 1);
    const spans = cells?.slice(first, i + 1).flat().sort((a,b) => a.start - b.start);
    const intervals = [];
    for (const {start,end} of spans || []) {
      const last = intervals.at(-1);
      if (last?.end === start) last.end = end;
      else intervals.push({start,end});
    }
    const converted = !cells ? "Chicago conversion unavailable" :
      intervals.length ? intervals.map(serverRange).join(" · ") : "Clocks skip this hour in the preview week";
    slots.push(h("div", {class:"tva-slot"}, h("span", {text:wall}), h("small", {text:converted})));
  }
  return slots.length ? slots : "Unavailable";
}

export function applicantSchedules406(h, p, now) {
  const monday = usualMonday406(now);
  const start = Date.parse(monday + "T00:00:00Z");
  const usual = {monday, label:"Usual week", dates:"Preview · " + dates.formatRange(start, start + 6 * 86400000)};
  return h("div", {class:"tva-schedules"}, [usual, ...holidays404].map(w => {
    const mask = w === usual ? p.hours : p.holidays?.[w.monday];
    const valid = typeof mask === "string" && /^[01]{168}$/.test(mask);
    const status = mask == null || valid ? hours404(mask) : "Hours unavailable";
    let content;
    if (!valid || !mask.includes("1")) {
      const reason = mask == null ? "No answer for this week." : !valid ? "Could not read this schedule." :
        w === usual ? "No regular hours selected." : "Unavailable all week.";
      content = h("p", {class:"muted", text:reason});
    } else {
      let cells;
      try { cells = weeklyIntervals402(p.zone, w.monday); }
      catch (error) { if (!(error instanceof RangeError)) throw error; }
      content = h("dl", null, days.map((day,d) => h("div", null,
        h("dt", {text:day}), h("dd", null, daySlots(h, mask, cells, d)))));
    }
    return h("section", {class:"tva-week"},
      h("header", null, h("h4", {text:w.label}), h("strong", {text:status})),
      h("small", {text:w.dates}), content);
  }));
}
