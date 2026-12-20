// Input is a Unix timestamp in seconds. Resolve the abbreviation for the event date.
const chicago = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/Chicago", weekday: "short", month: "short", day: "numeric", year: "numeric",
  hour: "numeric", minute: "2-digit", timeZoneName: "short",
});
export function serverTime394(at: number): string {
  return chicago.format(at * 1000);
}

const endClock = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/Chicago", hour: "numeric", minute: "2-digit", timeZoneName: "short",
});

// Discord renders native timestamps in the viewer's zone. Server labels
// stay plain so they also work in Scheduled Event descriptions and menus.
export function serverSlot397(at: number, end?: number): string {
  const first = serverTime394(at);
  if (end === undefined || end <= at) return "Server " + first;
  const endTime = endClock.format(end * 1000);
  const last = serverTime394(end);
  const date = (full: string, clock: string) => full.slice(0, -clock.length);
  const startTime = endClock.format(at * 1000);
  const same = first.endsWith(startTime) && last.endsWith(endTime) && date(first, startTime) === date(last, endTime);
  return "Server " + first + " – " + (same ? endTime : last);
}

export function discordDate397(at: number, style: "F" | "f" = "F"): string {
  return "<t:" + at + ":" + style + "> · " + serverSlot397(at);
}

export function discordWindow397(at: number, end: number, style: "F" | "f" = "F", relative = false): string {
  return "<t:" + at + ":" + style + "> – <t:" + end + ":t>" + (relative ? " · <t:" + at + ":R>" : "") +
    "\n" + serverSlot397(at, end);
}
