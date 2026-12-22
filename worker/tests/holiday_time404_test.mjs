// node --test tests/holiday_time404_test.mjs tests/weekly_time394.mjs
import assert from "node:assert/strict";
import test from "node:test";
import { weeklyMap, weeklyRanges, weeklyIntervals402 } from "../public/static/weekly-time394.js";
import { titanClock407, chicagoRange407 } from "../public/static/titan-week402.js";

const christmas = "2026-12-21", newYear = "2026-12-28";
const before = "2026-12-14", after = "2027-01-04";
const server = "America/Chicago";
const utc = text => Date.parse(text + ":00Z") / 1000;
const mask = (...hours) => Array.from({length:168}, (_,i) => hours.includes(i) ? "1" : "0").join("");
const full = "1".repeat(168), none = mask();
const player = (zone, hours, holidays) => ({zone, hours, holidays, sizes:[20]});

test("local Monday midnight has a labeled Sunday Chicago comparison and projects to the same hour for the planner",()=>{
  const east="America/New_York",central=titanClock407(server);
  const [slot]=weeklyIntervals402(east,after)[0];
  assert.equal(titanClock407(east).range(slot),"Mon Jan 4 · 12 am – 1 am EST");
  assert.equal(central.badge(slot.start,0),"Sun 11pm CST");
  assert.equal(chicagoRange407(slot),"Sun Jan 3 · 11 pm – Mon Jan 4 · 12 am CST");
  const answer=player(east,mask(0),{[newYear]:none});
  assert.deepEqual(weeklyRanges(answer,server,newYear,true),[slot]);
  assert.deepEqual(weeklyRanges(answer,server,after,true).filter(r=>r.start<slot.end),[]);
});

test("Chicago comparisons preserve partial hours and label daylight time",()=>{
  const central=titanClock407(server);
  const [slot]=weeklyIntervals402("Asia/Kathmandu","2027-06-07")[0];
  assert.equal(central.badge(slot.start,0),"Sun 1:15pm CDT");
  assert.equal(chicagoRange407(slot),"Sun Jun 6 · 1:15 pm – 2:15 pm CDT");
});

test("both clock labels follow the chosen week and region across daylight changes",()=>{
  const chicago=titanClock407(server),ny=titanClock407("America/New_York");
  const winter=weeklyIntervals402("America/New_York",after).flat();
  const summer=weeklyIntervals402("America/New_York","2027-06-07").flat();
  const change=weeklyIntervals402(server,"2027-03-08").flat();
  assert.equal(ny.abbreviations(winter),"EST");
  assert.equal(chicago.abbreviations(winter),"CST");
  assert.equal(ny.abbreviations(summer),"EDT");
  assert.equal(chicago.abbreviations(summer),"CDT");
  assert.equal(chicago.abbreviations(change),"CST / CDT");
  assert.equal(titanClock407("Europe/London").abbreviations(summer),"BST");
  assert.equal(titanClock407("Europe/Paris").abbreviations(winter),"CET");
  assert.equal(titanClock407("Australia/Sydney").abbreviations(winter),"AEDT");
  assert.equal(titanClock407("Asia/Kathmandu").abbreviations(winter),"GMT+5:45");
});

test("clock changes retain both fall instants and skip the nonexistent spring hour",()=>{
  const central=titanClock407(server),sunday=6*24;
  const repeated=weeklyIntervals402(server,"2027-11-01")[sunday+1];
  assert.deepEqual(repeated.map(t=>central.badge(t.start,6)),["1am CDT","1am CST"]);
  assert.equal(chicagoRange407(repeated[0]),"Sun Nov 7 · 1 am CDT – 1 am CST");
  assert.deepEqual(weeklyIntervals402(server,"2027-03-08")[sunday+2],[]);
});

test("separate holiday answers override recurring hours only on the two dated weeks", () => {
  const p = player(server, mask(4), {[christmas]: mask(10), [newYear]: mask(20), [after]: full});
  for (const [monday, hour] of [[before,4], [christmas,10], [newYear,20], [after,4]]) {
    const expected = utc(monday+"T06:00") + hour*3600;
    for (const strict of [true,false]) {
      const slots = weeklyMap([p],server,monday,20,1,strict).slots;
      assert.deepEqual(slots.filter(s=>s.count).map(s=>s.start),[expected]);
      assert.deepEqual(weeklyRanges(p,server,monday,strict),[{start:expected,end:expected+3600}]);
    }
  }
});

test("an unanswered week differs from explicit unavailability, and the same zone can have different masks", () => {
  const legacy = {zone:server,hours:full,sizes:[20]};
  const unavailable = player(server,full,{[christmas]:none});
  const broken = player(server,full,{[christmas]:"1"});
  const yes = {...player(server,none,{[christmas]:full}),history:[20]};
  const wrongSize = {...yes,sizes:[10]};
  const responses = Object.freeze([legacy,unavailable,broken,wrongSize,yes]);
  const regular = weeklyMap(responses,server,christmas,20);
  assert.deepEqual(regular.cells[0][0][0].people,[yes,legacy]);
  const strict = weeklyMap(responses,server,christmas,20,1,true);
  assert.deepEqual(strict.cells[0][0][0].people,[yes]);
  assert.equal(strict.cells[0][0][0].prior,1);
  assert.equal(weeklyRanges(legacy,server,christmas).length,1);
  assert.deepEqual(weeklyRanges(legacy,server,christmas,true),[]);
  assert.deepEqual(weeklyRanges(unavailable,server,christmas),[]);
  assert.deepEqual(weeklyRanges(broken,server,christmas),[]);
  assert.deepEqual(weeklyRanges(yes,server,newYear,true),[]);
});

test("an overnight raid needs both answers, while midnight as an end is exclusive", () => {
  const both = player(server,none,{[christmas]:mask(166,167),[newYear]:mask(0,1)});
  const early = player(server,full,{[christmas]:mask(166,167)});
  const late = player(server,full,{[newYear]:mask(0,1)});
  const people = [both,early,late];
  assert.deepEqual(weeklyMap(people,server,christmas,20,4,true).cells[6][22][0].people,[both]);
  assert.deepEqual(weeklyMap(people,server,christmas,20,2,true).cells[6][22][0].people,[both,early]);
  assert.equal(weeklyMap(people,server,christmas,20,4).cells[6][22][0].count,3);
  const jan = player(server,mask(0,1),{[newYear]:mask(166,167)});
  assert.equal(weeklyMap([jan],server,newYear,20,4,true).cells[6][22][0].count,1);
  assert.equal(weeklyMap([jan],server,newYear,20,5,true).cells[6][22][0].count,0);
});

test("Chicago's Sunday and Monday can draw on different local weeks", () => {
  const east = player("Pacific/Kiritimati",none,{[newYear]:mask(0,1)});
  const west = player("Pacific/Honolulu",none,{[christmas]:mask(166,167)});
  const sunday = weeklyMap([east,west],server,christmas,20,2,true);
  assert.deepEqual(sunday.cells[6][4][0].people,[east]);
  assert.deepEqual(weeklyRanges(east,server,christmas,true),
    [{start:utc("2026-12-27T10:00"),end:utc("2026-12-27T12:00")}]);
  const monday = weeklyMap([east,west],server,newYear,20,2,true);
  assert.deepEqual(monday.cells[0][2][0].people,[west]);
  assert.deepEqual(weeklyRanges(west,server,newYear,true),
    [{start:utc("2026-12-28T08:00"),end:utc("2026-12-28T10:00")}]);
});

test("Kathmandu holiday midnight falls at 12:15 pm Sunday in Chicago", () => {
  const both = player("Asia/Kathmandu",none,{[christmas]:mask(167),[newYear]:mask(0)});
  const missing = player("Asia/Kathmandu",full,{[christmas]:mask(167),[newYear]:none});
  const available = weeklyMap([both,missing],server,christmas,20,2,true).slots.filter(s=>s.count);
  assert.equal(available.length,1);
  assert.equal(available[0].start,utc("2026-12-27T17:15"));
  assert.deepEqual(available[0].people,[both]);
  assert.deepEqual(weeklyRanges(both,server,christmas,true),
    [{start:utc("2026-12-27T17:15"),end:utc("2026-12-27T19:15")}]);
});

test("every supported zone switches from unavailable to available precisely at its local Monday", () => {
  // Independent UTC check for both the first and the last date in the poll.
  const zones = new Set([...Intl.supportedValuesOf("timeZone"),"Etc/GMT+12","Pacific/Kiritimati"]);
  const people = [...zones].map(zone=>player(zone,none,{[christmas]:full,[newYear]:full}));
  for (const [week, boundary] of [[before,"2026-12-21"],[christmas,"2026-12-21"],
    [newYear,"2027-01-04"],[after,"2027-01-04"]]) {
    const first = utc(week+"T06:00");
    const {slots,skipped} = weeklyMap(people,server,week,20,4,true);
    assert.equal(skipped,0);
    const probes = [0,1,5,12,23,25,96,576,595,621,655,656,657,670,671].map(i=>slots[i]);
    for (const p of people) {
      const clock = new Intl.DateTimeFormat("en-US",{timeZone:p.zone,year:"numeric",month:"2-digit",day:"2-digit"});
      const answers = t => {
        const parts = Object.fromEntries(clock.formatToParts(t*1000).map(v=>[v.type,v.value]));
        const date = [parts.year,parts.month,parts.day].join("-");
        return date>=christmas && date<after;
      };
      for (const slot of probes) {
        const expected = answers(slot.start) && answers(slot.start+4*3600-1);
        assert.equal(slot.people.includes(p),expected,p.zone+" at "+slot.start);
      }
      const ranges = weeklyRanges(p,server,week,true);
      assert.ok(ranges.length<=1);
      for (const {start,end} of ranges) {
        assert.ok(start>=first && end<=first+7*86400 && start<end);
        assert.ok(answers(start) && answers(end-1));
        if (start!==first) assert.equal(answers(start-1),false,p.zone+" start "+boundary);
        if (end!==first+7*86400) assert.equal(answers(end),false,p.zone+" end "+boundary);
      }
      assert.equal(ranges.length,Number(answers(first)||answers(first+7*86400-1)));
    }
  }
});
