// Weekly poll (.394). Unix seconds at every boundary except the JS Date/Intl API.
const HOUR = 3600, DAY = 24 * HOUR, WEEK = 7 * DAY;

// Same wall-clock projection as raid-zones380. Never use the host's local clock.
function clock(zone) {
  if (typeof zone !== "string" || !/^[a-zA-Z][a-zA-Z0-9+_/-]{0,63}$/.test(zone)) throw new RangeError("invalid_zone");
  const format = new Intl.DateTimeFormat("en-US", {
    timeZone: zone, calendar: "gregory", numberingSystem: "latn", hourCycle: "h23",
    year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit"
  });
  return at => {
    const p = Object.fromEntries(format.formatToParts(at * 1000).map(part => [part.type, part.value]));
    const date = new Date(0);
    date.setUTCFullYear(+p.year, +p.month - 1, +p.day);
    date.setUTCHours(+p.hour, +p.minute, +p.second);
    return date.getTime() / 1000;
  };
}

function dateLabel(wall) {
  return new Date(wall * 1000).toISOString().slice(0, 10);
}

function mondayWall(monday) {
  if (typeof monday !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(monday)) throw new RangeError("invalid_week");
  const wall = Date.parse(monday + "T00:00:00Z") / 1000;
  if (!Number.isFinite(wall) || dateLabel(wall) !== monday || new Date(wall * 1000).getUTCDay() !== 1) {
    throw new RangeError("invalid_week");
  }
  return wall;
}

export function weekMonday(zone, now = Math.floor(Date.now() / 1000)) {
  const wall = clock(zone)(now);
  return dateLabel(wall - (new Date(wall * 1000).getUTCDay() + 6) % 7 * DAY);
}

export function weekShift(monday, weeks) {
  if (!Number.isInteger(weeks)) throw new RangeError("invalid_week");
  return dateLabel(mondayWall(monday) + weeks * WEEK);
}

// Each span has one UTC offset. Probe six hours apart (well inside the
// spacing of IANA transitions), then locate a changed offset to the second.
// Padding covers either side of the date line and raids ending next week.
function spans(zone, base, first = base - DAY, end = base + WEEK + DAY + 6 * HOUR) {
  const wall = clock(zone);
  const out = [];
  let from = first, offset = wall(from) - from;
  const step = 6 * HOUR;
  for (let at = from + step; at <= end; at += step) {
    const next = wall(at) - at;
    if (next === offset) continue;
    let low = at - step, high = at;
    while (high - low > 1) {
      const mid = Math.floor((low + high) / 2);
      if (wall(mid) - mid === offset) low = mid;
      else high = mid;
    }
    out.push({from, to: high, offset});
    from = high;
    offset = next;
  }
  out.push({from, to: end, offset});
  return out;
}

// Intersect the entire elapsed [start, end) with each local offset span.
// A fractional-hour offset can require both adjacent boxes. A skipped hour
// requires no box, and the same weekly box covers both copies of a fold.
function localHours(periods, base, start, stop, visit) {
  for (const {from, to, offset} of periods) {
    const first = Math.max(start, from), end = Math.min(stop, to);
    if (first >= end) continue;
    const limit = Math.ceil((end + offset - base) / HOUR);
    for (let i = Math.floor((first + offset - base) / HOUR); i < limit; i++) {
      const at = base + i * HOUR - offset;
      // Keep the signed wall-hour index. Wrapping Sunday to Monday here
      // would also wrap a dated answer onto a different local week.
      visit(i, Math.max(first, at), Math.min(end, at + HOUR));
    }
  }
}

function requiredHours(periods, base, start, duration) {
  const required = [];
  localHours(periods, base, start, start + duration * HOUR, hour => required.push(hour));
  return required;
}

function validHours(hours) {
  return typeof hours === "string" && /^[01]{168}$/.test(hours);
}

const unavailable = "0".repeat(168);

// A viewer week can touch both neighboring weeks for people elsewhere.
// Precompute the three local masks once per person, keeping the shared
// quarter-hour projections independent of who supplied a holiday reply.
function hourWindow(base, requireHoliday) {
  const weeks = [base - WEEK, base, base + WEEK].map(dateLabel);
  return person => weeks.map(week => {
    if (week !== "2026-12-21" && week !== "2026-12-28") return person.hours;
    const mask = person.holidays?.[week];
    if (mask === undefined) return requireHoliday ? unavailable : person.hours;
    return validHours(mask) ? mask : unavailable;
  }).join("");
}

// Validate a proposed run against the same dated local boxes as the planner.
// Check one six-hour offset span, including any transition inside the raid.
export function covers414(person, start, minutes) {
  if (!validHours(person?.hours) || !Number.isInteger(minutes) || minutes < 1 || minutes > 360) return false;
  const base = Math.floor((start + 3 * DAY) / WEEK) * WEEK - 3 * DAY;
  const hours = hourWindow(base, true)(person);
  const required = requiredHours(spans(person.zone, base, start, start + 6 * HOUR), base, start, minutes / 60);
  return required.length > 0 && required.every(hour => hours[168 + hour] === "1");
}

// The local poll has 168 recurring choices. Preserve both real intervals for
// a repeated hour and leave a skipped hour empty for this particular week.
export function weeklyIntervals402(zone,monday) {
  const base = mondayWall(monday);
  const cells = Array.from({length:168}, () => []);
  for (const period of spans(zone,base)) {
    localHours([period],base,base-period.offset,base+WEEK-period.offset,
      (i,start,end) => cells[i].push({start,end}));
  }
  return cells;
}

/** Exact availability in this viewer week, including partial hours that the
 * whole-hour start grid cannot show. End is exclusive. */
export function weeklyRanges(person, zone, monday, requireHoliday = false) {
  if (!validHours(person?.hours)) throw new RangeError("invalid_hours");
  const base = mondayWall(monday);
  const hours = hourWindow(base, requireHoliday)(person);
  const viewer = spans(zone, base);
  const periods = person.zone === zone ? viewer : spans(person.zone, base);
  const ranges = [];
  for (const {from, to, offset} of viewer) {
    const first = Math.max(from, base - offset), stop = Math.min(to, base + WEEK - offset);
    localHours(periods, base, first, stop, (hour, start, end) => {
      if (hours[168 + hour] !== "1") return;
      const prev = ranges.at(-1);
      if (prev?.end === start) prev.end = end;
      else ranges.push({start, end});
    });
  }
  return ranges;
}

/** One response per account. Names are display labels, never identity keys.
 * cells[Monday=0..Sunday=6][hour] lists the actual starts in time order.
 * A gap is [], and a repeated start has two separately counted slots. */
export function weeklyMap(responses, zone, monday, size, duration = 1, requireHoliday = false) {
  if (![10, 20, 40].includes(size)) throw new RangeError("invalid_size");
  if (!Number.isInteger(duration) || duration < 1 || duration > 6) throw new RangeError("invalid_duration");
  const base = mondayWall(monday);
  const viewer = spans(zone, base);
  const cells = Array.from({length: 7}, () => Array.from({length: 24}, () => []));
  const slots = [];
  // Keep the hourly grid, but rank every real quarter hour, including
  // starts at :15, :30 and :45 in the viewer's time zone.
  for (let q = 0; q < 168*4; q++) {
    const i = Math.floor(q/4);
    for (const {from, to, offset} of viewer) {
      const start = base + q * HOUR/4 - offset;
      if (start < from || start >= to) continue;
      const slot = {start, minute:(q%4)*15, count: 0, prior: 0, people: []};
      if (slot.minute===0) cells[Math.floor(i / 24)][i % 24].push(slot);
      slots.push(slot);
    }
  }

  const byZone = new Map();
  const hoursFor = hourWindow(base, requireHoliday);
  const previous = person => Array.isArray(person.history) && person.history.includes(size);
  const people = responses.filter(person => Array.isArray(person?.sizes) && person.sizes.includes(size));
  people.sort((a, b) => Number(previous(b)) - Number(previous(a)) || String(a.name).localeCompare(String(b.name)));
  let skipped = 0;
  for (const person of people) {
    if (!validHours(person.hours)) {
      skipped++;
      continue;
    }
    // Reuse the projection across all respondents sharing a time zone.
    if (!byZone.has(person.zone)) {
      try {
        const periods = person.zone === zone ? viewer : spans(person.zone, base);
        byZone.set(person.zone, slots.map(slot => requiredHours(periods, base, slot.start, duration)));
      } catch (error) {
        if (!(error instanceof RangeError)) throw error;
        byZone.set(person.zone, null); // Older browsers may lack a zone known to the server.
      }
    }
    const required = byZone.get(person.zone);
    if (!required) {
      skipped++;
      continue;
    }
    const prior = previous(person);
    const hours = hoursFor(person);
    for (const [i, slot] of slots.entries()) {
      if (!required[i].every(hour => hours[168 + hour] === "1")) continue;
      slot.people.push(person);
      slot.count++;
      if (prior) slot.prior++;
    }
  }
  return {cells, slots, skipped};
}
