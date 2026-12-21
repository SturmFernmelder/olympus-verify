// node --test tests/weekly_time394.mjs
import assert from "node:assert/strict";
import test from "node:test";
import {weeklyMap, weeklyRanges, weekMonday, weekShift, weeklyIntervals402} from "../public/static/weekly-time394.js";

const utc = iso => Date.parse(iso + ":00Z") / 1000;
const week = "2026-12-14";
const hours = (...indices) => Array.from({length: 168}, (_, i) => indices.includes(i) ? "1" : "0").join("");
const person = (name, zone, hours, history = [], sizes = [40]) => ({name, zone, hours, history, sizes});
const always = "1".repeat(168);
const sunday = 6 * 24;

test("Titan's local week keeps Monday midnight in the previous server day and preserves each weekday",()=>{
  const local=weeklyIntervals402("Asia/Kathmandu",week);
  assert.equal(local.length,168);
  assert.deepEqual(local[0],[{start:utc("2026-12-13T18:15"),end:utc("2026-12-13T19:15")}]);
  assert.deepEqual(local[sunday+23],[{start:utc("2026-12-20T17:15"),end:utc("2026-12-20T18:15")}]);
  for(let i=0;i<168;i++){
    const attendee=person("Test","Asia/Kathmandu",hours(i));
    assert.deepEqual(local[i],weeklyRanges(attendee,attendee.zone,week));
  }
});

test("Titan shows both repeated hours, skips local gaps and retains half-hour DST changes",()=>{
  const chicago="America/Chicago";
  const spring=weeklyIntervals402(chicago,"2027-03-08");
  assert.deepEqual(spring[sunday+2],[]);
  assert.equal(spring[sunday+1][0].end,spring[sunday+3][0].start);
  const fall=weeklyIntervals402(chicago,"2027-11-01");
  assert.deepEqual(fall[sunday+1],[
    {start:utc("2027-11-07T06:00"),end:utc("2027-11-07T07:00")},
    {start:utc("2027-11-07T07:00"),end:utc("2027-11-07T08:00")}
  ]);
  const partial=weeklyIntervals402("Australia/Lord_Howe","2027-09-27")[sunday+2];
  assert.equal(partial[0].end-partial[0].start,1800);
});

test("a full local evening stays discoverable outside the viewer's hourly grid",()=>{
  const guest=person("Nepal","Asia/Kathmandu",hours(18,19,20,21));
  const {slots,cells}=weeklyMap([guest],"UTC",week,40,4);
  assert.equal(Math.max(...cells.flat(2).map(s=>s.count)),0);
  const available=slots.filter(s=>s.count);
  assert.deepEqual(available.map(s=>s.start),[utc(week+"T12:15")]);
  assert.equal(available[0].people[0],guest);
});

test("the viewer's Monday follows the date line and calendar arithmetic across leap day and New Year", () => {
  const now = utc("2026-12-20T10:00");
  assert.equal(weekMonday("Pacific/Kiritimati", now), "2026-12-21");
  assert.equal(weekMonday("Pacific/Kiritimati", now - 1), week);
  assert.equal(weekMonday("Etc/GMT+12", now), week);
  assert.equal(weekShift("2028-02-28", 1), "2028-03-06");
  assert.equal(weekShift("2027-01-04", -1), "2026-12-28");
});

test("size-specific history leads, with distinct accounts even for equal display names", () => {
  const first = person("Amy", "UTC", always, [20], [10, 20, 40]);
  const veteran = person("Zoe", "UTC", always, [10, 40], [10, 40]);
  const sameName = person("Amy", "UTC", always, [40], [20, 40]);
  const unavailable = person("Max", "UTC", hours(1), [40]);
  const responses = Object.freeze([first, veteran, sameName, unavailable]);
  const {cells, skipped} = weeklyMap(responses, "UTC", week, 40, 2);
  assert.equal(skipped, 0);
  assert.equal(cells.length, 7);
  assert.ok(cells.every(day => day.length === 24 && day.every(cell => cell.length === 1)));
  assert.deepEqual(cells[0][0], [{
    start: utc("2026-12-14T00:00"), minute: 0, count: 3, prior: 2, people: [sameName, veteran, first]
  }]);
  assert.deepEqual(weeklyMap(responses, "UTC", week, 20).cells[0][0][0].people, [first, sameName]);
  assert.deepEqual(weeklyMap(responses, "UTC", week, 10).cells[0][0][0].people, [veteran, first]);
});

test("the entire duration must be available, including Monday after the displayed Sunday", () => {
  const full = person("Full", "UTC", hours(167, 0, 1, 2, 3, 4));
  const hole = person("Hole", "UTC", hours(167, 0, 1, 3, 4), [40]);
  const {cells} = weeklyMap([hole, full], "UTC", week, 40, 6);
  assert.deepEqual(cells[6][23][0].people, [full]);
  assert.equal(cells[6][23][0].prior, 0);
  assert.equal(cells[6][22][0].count, 0);
  assert.equal(cells[0][0][0].count, 0);
});

test("half-hour and quarter-hour projections require all touched boxes on either side of midnight", () => {
  const india = person("India", "Asia/Kolkata", hours(5, 6));
  const nepal = person("Nepal", "Asia/Kathmandu", hours(5, 6));
  const late = person("Late", "Asia/Kathmandu", hours(6));
  const early = person("Early", "Asia/Kolkata", hours(5));
  assert.deepEqual(weeklyMap([india, nepal, late, early], "UTC", week, 40).cells[0][0][0].people, [india, nepal]);
  const both = person("Both", "UTC", hours(sunday + 18, sunday + 19));
  const one = person("One", "UTC", hours(sunday + 18));
  const {cells} = weeklyMap([both, one], "Asia/Kathmandu", week, 40);
  assert.equal(cells[0][0][0].start, utc("2026-12-13T18:15"));
  assert.deepEqual(cells[0][0][0].people, [both]);
});

test("US and EU clock changes on different weeks move the same recurring response", () => {
  const responses = [person("West", "America/Chicago", hours(12))];
  for (const [monday, hour] of [["2027-03-08", 19], ["2027-03-15", 18], ["2027-03-29", 19]]) {
    const {cells} = weeklyMap(responses, "Europe/Berlin", monday, 40);
    assert.equal(cells[0][hour][0].count, 1);
    assert.equal(cells.flat(2).filter(s => s.count).length, 1);
  }
});

test("spring-forward skips the nonexistent start and requires the real elapsed hours", () => {
  const full = person("Full", "America/Chicago", hours(sunday + 1, sunday + 3));
  const gap = person("Gap", "America/Chicago", hours(sunday + 1, sunday + 2));
  const {cells} = weeklyMap([full, gap], "America/Chicago", "2027-03-08", 40, 2);
  assert.equal(cells.flat(2).length, 167);
  assert.deepEqual(cells[6][2], []);
  assert.equal(cells[6][1][0].start, utc("2027-03-14T07:00"));
  assert.deepEqual(cells[6][1][0].people, [full]);
  assert.equal(cells[6][3][0].start, utc("2027-03-14T08:00"));
});

test("fall-back offers both starts with separate counts and treats the local box as both occurrences", () => {
  const both = person("Both", "America/Chicago", hours(sunday + 1));
  const early = person("Early", "UTC", hours(sunday + 6), [40]);
  const late = person("Late", "UTC", hours(sunday + 7));
  const {cells} = weeklyMap([late, early, both], "America/Chicago", "2027-11-01", 40);
  assert.equal(cells.flat(2).length, 169);
  assert.deepEqual(cells[6][1], [
    {start: utc("2027-11-07T06:00"), minute: 0, count: 2, prior: 1, people: [early, both]},
    {start: utc("2027-11-07T07:00"), minute: 0, count: 2, prior: 0, people: [both, late]}
  ]);
  const two = weeklyMap([both], "America/Chicago", "2027-11-01", 40, 2);
  assert.deepEqual(two.cells[6][1].map(s => s.count), [1, 0]);
});

test("Lord Howe's half-hour fold repeats only part of 01:00, and Apia can skip a whole day", () => {
  const first = person("First", "Australia/Lord_Howe", hours(sunday + 1));
  const full = person("Full", "Australia/Lord_Howe", hours(sunday + 1, sunday + 2));
  const {cells} = weeklyMap([first, full], "UTC", "2027-03-29", 40);
  assert.deepEqual(cells[5][14][0].people, [first, full]);
  assert.deepEqual(cells[5][15][0].people, [full]);
  const local = weeklyMap([], "Australia/Lord_Howe", "2027-03-29", 40);
  assert.equal(local.cells[6][1].length, 1);
  assert.equal(local.cells[6][2][0].start, utc("2027-04-03T15:30"));
  const apia = weeklyMap([], "Pacific/Apia", "2011-12-26", 40);
  assert.equal(apia.cells[4].flat().length, 0);
  assert.equal(apia.cells.flat(2).length, 144);
});

test("invalid inputs cannot silently fall back to the host zone or count malformed rows", () => {
  for (const bad of ["2026-12-15", "2026-02-30", "tomorrow", null]) {
    assert.throws(() => weeklyMap([], "UTC", bad, 10), RangeError);
  }
  for (const zone of [undefined, "", "+05:30", "Invalid/Zone"]) {
    assert.throws(() => weeklyMap([], zone, week, 10), RangeError);
  }
  for (const duration of [0, 2.5, 7, "2"]) assert.throws(() => weeklyMap([], "UTC", week, 10, duration), RangeError);
  assert.throws(() => weeklyMap([], "UTC", week, 25), RangeError);
  const good = person("Good", "UTC", always);
  const {cells, skipped} = weeklyMap([good, person("A", "Invalid/Zone", always), person("B", "UTC", "1"),
    person("C", "UTC", "x".repeat(168)), person("D", undefined, always, [], [20])], "UTC", week, 40);
  assert.equal(skipped, 3);
  assert.deepEqual(cells[0][0][0].people, [good]);
});

test("1,000 respondents sharing zones are counted once per available start", () => {
  const responses = Array.from({length: 1000}, (_, i) =>
    person("Player " + i, i % 2 ? "America/Chicago" : "Asia/Kathmandu", always, i % 4 ? [] : [40]));
  const {cells, skipped} = weeklyMap(responses, "Europe/Berlin", "2027-10-25", 40, 6);
  assert.equal(skipped, 0);
  assert.equal(cells.flat(2).length, 169);
  for (const slot of cells.flat(2)) {
    assert.equal(slot.count, 1000);
    assert.equal(slot.prior, 250);
    assert.equal(new Set(slot.people).size, 1000);
  }
});

test("individual ranges merge adjacent boxes, preserve partial hours and clip both ends of the viewer week", () => {
  const nepal = person("Nepal", "Asia/Kathmandu", hours(5, 6));
  assert.deepEqual(weeklyRanges(nepal, "UTC", week), [
    {start: utc("2026-12-14T00:00"), end: utc("2026-12-14T01:15")},
    {start: utc("2026-12-20T23:15"), end: utc("2026-12-21T00:00")}
  ]);
  const india = person("India", "Asia/Kolkata", hours(29, 31));
  assert.deepEqual(weeklyRanges(india, "UTC", week), [
    {start: utc("2026-12-14T23:30"), end: utc("2026-12-15T00:30")},
    {start: utc("2026-12-15T01:30"), end: utc("2026-12-15T02:30")}
  ]);
  assert.deepEqual(weeklyRanges(person("None", "UTC", hours()), "UTC", week), []);
  assert.throws(() => weeklyRanges(person("Bad", "UTC", "1"), "UTC", week), RangeError);
  assert.throws(() => weeklyRanges(person("Bad", "Wrong/Clock", always), "UTC", week), RangeError);
});

test("individual ranges merge actual continuous time through gaps and repeated hours", () => {
  const spring = person("Spring", "America/Chicago", hours(sunday + 1, sunday + 3));
  assert.deepEqual(weeklyRanges(spring, "UTC", "2027-03-08"), [
    {start: utc("2027-03-14T07:00"), end: utc("2027-03-14T09:00")}
  ]);
  const autumn = person("Autumn", "America/Chicago", hours(sunday + 1));
  assert.deepEqual(weeklyRanges(autumn, "UTC", "2027-11-01"), [
    {start: utc("2027-11-07T06:00"), end: utc("2027-11-07T08:00")}
  ]);
  const global = person("All", "Pacific/Kiritimati", always);
  for (const [monday, length] of [["2027-03-08", 167], ["2027-11-01", 169]]) {
    const ranges = weeklyRanges(global, "America/Chicago", monday);
    assert.equal(ranges.length, 1);
    assert.equal(ranges[0].end - ranges[0].start, length * 3600);
  }
});

test("all locally supported zones agree with an independent quarter-hour check across Europe's fall transition", () => {
  const zones = [...new Set(["UTC", "Etc/GMT+12", "Etc/GMT-14", ...Intl.supportedValuesOf("timeZone")])];
  const weekdays = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
  const people = zones.map((zone, z) => person(zone, zone,
    Array.from({length: 168}, (_, i) => (i + z) % 5 < 3 ? "1" : "0").join("")));
  const {cells, skipped} = weeklyMap(people, "Europe/Berlin", "2027-10-25", 40, 2);
  assert.equal(skipped, 0);
  const starts = [cells[0][0][0], ...cells[6][2], cells[6][23][0]];
  assert.equal(starts.length, 4);
  for (const p of people) {
    const format = new Intl.DateTimeFormat("en-GB", {timeZone: p.zone, weekday: "short", hour: "2-digit", hourCycle: "h23"});
    for (const slot of starts) {
      let expected = true;
      for (let t = slot.start; t < slot.start + 7200; t += 900) {
        const parts = Object.fromEntries(format.formatToParts(t * 1000).map(({type, value}) => [type, value]));
        const index = weekdays.indexOf(parts.weekday) * 24 + Number(parts.hour);
        if (p.hours[index] !== "1") expected = false;
      }
      assert.equal(slot.people.includes(p), expected, p.zone + " at " + slot.start);
    }
  }
});
