// Input is a Unix timestamp in seconds. Resolve the abbreviation for the event date.
const chicago = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/Chicago", weekday: "short", month: "short", day: "numeric", year: "numeric",
  hour: "numeric", minute: "2-digit", timeZoneName: "short",
});
export function serverTime394(at: number): string {
  return chicago.format(at * 1000);
}
