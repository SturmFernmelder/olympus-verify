// Run with node --test tests/titan_plan409_test.mjs from worker/.
import test from "node:test";
import assert from "node:assert/strict";
import { plan409, goals409, preview415 } from "../public/static/titan-plan409.js";

const christmas = "2026-12-21", newYear = "2026-12-28";
const utc = value => Date.parse(value + "Z") / 1000;
const now = utc("2026-12-21T06:00");
const normal = utc("2027-01-06T12:00");
const full = "1".repeat(168);
const mask = (...hours) => Array.from({length:168},(_,i) => Number(hours.includes(i))).join("");
const build = {
  tank:{cls:"warrior",spec:"protection"}, healer:{cls:"priest",spec:"holy"},
  melee:{cls:"rogue",spec:"combat"}, ranged:{cls:"mage",spec:"frost"}
};
const player = (id,role,options={}) => ({
  id:String(id),name:"Player " + id,zone:"America/Chicago",sizes:[10,20,40],
  hours:full,holidays:{},role,...build[role],flex:[],lead:[],history:[],verified:true,...options
});
const sample = (size,qty=goals409[size]) => Object.entries(qty).flatMap(([role,n]) =>
  Array.from({length:n},(_,i) => player(role+i,role,{sizes:[size]})));
const regular = people => plan409(people,{now:normal})[0];
const compare = (week,size,duration) =>
  week.comparisons.find(c => c.size === size && c.duration === duration);
const picks = item => item.teams.flatMap(t => t.slots.filter(Boolean));
const selected = item => picks(item).map(s => s.person.id);

test("custom times include calendar conflicts, empty windows and the last full run without changing the proposal", () => {
  const raid = sample(20);
  raid[0].lead = [20];
  const start = utc("2026-12-22T00:15");
  for (const p of raid) p.holidays = {[christmas]:mask(18,19,20,21)};
  const original = structuredClone(raid);
  const week = plan409(raid,{now:now+1,blocked:[{start:start+3*3600-1,end:start+3*3600}]})[0];
  const row = compare(week,20,3);
  const planned = structuredClone(week.choices);
  assert.equal(row.best.start,start-900);
  assert.equal(preview415(row,row.best.start).conflict,false);
  const run = preview415(row,start);
  assert.equal(run.conflict,true);
  assert.equal(run.pool.length,20);
  assert.equal(run.teams[0].lead,raid[0]);
  assert.deepEqual(selected(run),selected(row.best));
  assert.equal(preview415(row,now),null);
  assert.equal(preview415(row,start+1),null);
  const last = preview415(row,now+21*3600);
  assert.deepEqual(last.pool,[]);
  assert.equal(last.teams[0].slots.length,20);
  assert.deepEqual(picks(last),[]);
  assert.equal(preview415(row,now+21*3600+900),null);
  assert.deepEqual(week.choices,planned);
  assert.deepEqual(raid,original);
  const unchecked = plan409(raid,{now,blocked:null})[0];
  assert.equal(preview415(compare(unchecked,20,3),start).conflict,null);
});

test("quarter-hour previews honor full-run holiday answers, local weeks, fractional zones and raid opt-ins", () => {
  const people = [
    player(1,"tank",{holidays:{[christmas]:mask(164,165)}}),
    player(2,"tank",{holidays:{[christmas]:mask(164)}}),
    player(3,"ranged",{zone:"Asia/Kathmandu",holidays:{[newYear]:mask(8)}}),
    player(4,"ranged",{zone:"UTC",holidays:{[christmas]:full}}),
    player(5,"ranged",{sizes:[20],holidays:{[christmas]:full}}),
    player(6,"ranged",{holidays:{[christmas]:full},...build.healer}),
    player(7,"ranged",{zone:"Invalid/Zone",holidays:{[christmas]:full}})
  ];
  const start = utc("2026-12-28T02:15");
  const row = compare(plan409(people,{now})[0],40,1);
  assert.equal(row.skipped,2);
  assert.deepEqual(selected(preview415(row,start)).sort(),["1","3"]);
  assert.deepEqual(selected(preview415(row,start+900)),["1"]);
  assert.deepEqual(selected(preview415(row,start-900)).sort(),["1","2"]);
  assert.equal(preview415(row,start).teams[0].slots.length,40);
});

test("Chicago preview starts omit the spring gap and distinguish both occurrences of a fall quarter hour", () => {
  const sunday = (date,p) => compare(plan409([p],{now:utc(date)})[0],40,1).times.filter(t=>t.day===6);
  const spring = sunday("2027-03-03T12:00",player(1,"ranged",{hours:mask(145,147)}));
  assert.equal(spring.length,89);
  assert.ok(!spring.some(t=>t.minute>=120&&t.minute<180));
  assert.equal(spring.find(t=>t.minute===105).pool.length,1);
  const fall = sunday("2027-10-27T12:00",player(2,"ranged",{hours:mask(145)}));
  assert.equal(fall.length,97);
  assert.deepEqual(fall.filter(t=>t.minute===75).map(t=>[t.start,t.pool.length]),[
    [utc("2027-11-07T06:15"),1],[utc("2027-11-07T07:15"),0]
  ]);
  assert.ok(fall.every((t,i)=>!i||t.start===fall[i-1].start+900));
});

test("week boundaries, missing submissions, elapsed starts and exact blocked intervals", () => {
  const people = [
    player(1,"tank",{holidays:{[christmas]:mask(0,1,2,3,4,5,6)}}),
    player(2,"ranged",{holidays:{[newYear]:mask(2)}}),
    player(3,"ranged",{holidays:{[christmas]:mask(164),[newYear]:mask(0)}}),
    player(4,"ranged",{zone:"UTC",holidays:{[newYear]:mask(2)}}),
    player(5,"ranged",{holidays:{[christmas]:mask()}}), player(6,"ranged")
  ];
  const original = structuredClone(people);
  const result = plan409(people,{now:now + 3600,blocked:[{start:now + 2*3600,end:now + 6*3600}]});
  assert.deepEqual(result.map(w => w.monday),[christmas,newYear,"2027-01-11"]);
  const first = compare(result[0],40,1);
  assert.equal(first.days[0].start,now + 3600);
  assert.equal(first.days[0].count,1);
  assert.equal(compare(result[0],40,2).best,null);
  // Chicago Sunday 8 pm is already the following Monday for a UTC player.
  assert.deepEqual(first.best.pool.map(p => p.id),["3","4"]);
  assert.equal(first.best.start,utc("2026-12-28T02:00"));
  assert.equal(compare(result[1],40,1).best.pool.length,1);
  assert.equal(compare(result[2],40,1).best.pool.length,6);
  assert.deepEqual(people,original);
  const after = plan409(people,{now:utc("2026-12-28T06:00")});
  assert.deepEqual(after.map(w => w.monday),[newYear,"2027-01-11"]);
  assert.equal(compare(after[0],40,1).best.start,utc("2026-12-28T06:00"));
});

test("full real windows with fractional offsets, DST and invalid older zones", () => {
  const week = regular([
    player(1,"ranged",{zone:"Asia/Kathmandu",hours:mask(12,13,14,15)}),
    player(2,"ranged",{hours:mask(0,1,2,3,4)}),
    player(3,"ranged",{hours:mask(0,1,2,3)}), player(4,"ranged",{zone:"Invalid/Zone"}),
    player(5,"ranged",{zone:"Asia/Kathmandu",hours:mask(12,13,14,15)})
  ]);
  const result = compare(week,20,4);
  assert.equal(result.skipped,1);
  assert.equal(result.best.start,utc("2027-01-11T06:15"));
  assert.deepEqual(result.best.pool.map(p => p.id),["1","2","5"]);
  const spring = plan409([player(5,"healer",{hours:mask(145,147)})],{now:utc("2027-03-03T12:00")})[0];
  assert.equal(compare(spring,40,2).best.start,utc("2027-03-14T07:00"));
  const fall = plan409([player(6,"tank",{hours:mask(145)})],{now:utc("2027-10-27T12:00")})[0];
  assert.equal(compare(fall,40,2).best.start,utc("2027-11-07T06:00"));
});

test("pairing, independent volunteers and balanced damage with an odd single damage duty", () => {
  for (const n of [1,5,9]) {
    const people = sample(10,{tank:4,healer:6,melee:n,ranged:10-n});
    for (const p of people) if (["melee0","ranged0"].includes(p.id)) p.lead=[10];
    const row = regular(people).choices[0];
    assert.equal(row.teams.length,2);
    assert.equal(new Set(selected(row)).size,20);
    assert.equal(new Set(row.teams.map(t => t.lead.id)).size,2);
    for (const team of row.teams) {
      assert.equal(team.slots.length,10);
      assert.ok(team.slots.some(s => s.person === team.lead));
      const total = role => team.slots.filter(s => s.role === role).length;
      assert.equal(total("tank"),2);
      assert.equal(total("healer"),3);
      assert.ok(Math.abs(total("melee") * 2 - n) <= 1);
      for (const first of [0,5]) {
        const party = team.slots.slice(first,first+5);
        assert.ok(party.some(s => s.role === "tank"));
        assert.ok(party.some(s => s.role === "healer"));
      }
    }
    people.find(p => p.id === "melee0").lead = [];
    const single = regular(people).choices[0];
    assert.equal(single.teams.length,1);
    assert.equal(single.teams[0].lead.id,"ranged0");
    assert.equal(single.alternates.length,10);
  }
});

test("same-size combat evidence updates a full team, never counts another size or duplicates a visit", () => {
  const people = sample(10);
  people[0].lead = [10];
  people.push(player("last","tank",{sizes:[10],history:[20],verified:false}));
  people.push(player("outside","healer",{sizes:[],history:[10]}));
  const original = regular(people).choices[0];
  assert.deepEqual(original.alternates.map(p => p.id),["last"]);
  const extra = people.find(p => p.id === "last");
  extra.evidence = {10:3};
  const updated = regular(people).choices[0];
  assert.ok(selected(updated).includes("last"));
  extra.attendance={10:{attended:3}};
  people[1].attendance={10:{attended:4}};
  assert.ok(!selected(regular(people).choices[0]).includes("last"));
  assert.throws(() => regular([...people,people[0]]),/duplicate_person/);
});

test("legal flex only, volunteer fallback and unfillable seats remain vacant", () => {
  const people = sample(20);
  people[0].lead = [20];
  const healer = people.find(p => p.id === "healer4");
  Object.assign(healer,{role:"ranged",spec:"shadow",flex:["healer"]});
  const sum = regular(people).choices[0];
  assert.equal(picks(sum).length,20);
  assert.equal(picks(sum).find(s => s.person === healer).role,"healer");
  Object.assign(healer,{cls:"mage",spec:"frost"});
  assert.equal(picks(regular(people).choices[0]).length,19);
  const small = regular([player(1,"tank"),player(2,"tank"),player(3,"tank")]);
  assert.equal(picks(compare(small,20,3).best).length,2);
  assert.equal(compare(small,10,3).best.teams[0].lead,null);
  assert.deepEqual(regular([]).choices,[]);
});

test("compare real peaks separately from recommendations and enforce four hours total per Chicago day", () => {
  const people = [
    player(1,"ranged",{sizes:[20],hours:mask(16,17,18)}),
    player(2,"ranged",{sizes:[10],hours:mask(16,17,18,40,41,42,43)}),
    player(3,"ranged",{sizes:[10],hours:mask(16,17,18)}),
    player(4,"ranged",{sizes:[40],hours:mask(16,19,20,40)}),
    player(5,"ranged",{sizes:[40],hours:mask(16,40)})
  ];
  const week = regular(people);
  assert.equal(week.comparisons.length,6);
  assert.equal(compare(week,40,1).best.pool.length,2);
  assert.deepEqual(week.choices.map(x => [x.size,x.duration,x.pool.length]),[[20,3,1],[40,1,1],[10,4,1]]);
  assert.equal(week.choices[1].start,week.choices[0].start + 3 * 3600);
  assert.equal(compare(week,10,3).days[0].count,2);
  assert.equal(compare(week,10,3).days[1].count,1);
});

test("a three-hour full ranged core can beat a four-hour block and leader capacity is preserved", () => {
  const people = sample(20,{tank:2,healer:5,melee:9,ranged:5});
  for (const p of people) p.hours = p.id === "ranged4" ? mask(20,21,22) : mask(19,20,21,22);
  const candidate = people.find(p => p.id === "melee8");
  candidate.lead = [20];
  candidate.organizer = true;
  const result = regular(people).choices[0];
  assert.equal(result.duration,3);
  assert.equal(result.start,utc("2027-01-12T02:00"));
  assert.equal(result.teams[0].lead,candidate);
  assert.equal(picks(result).filter(s => s.role === "ranged").length,5);
});

test("unchecked calendar, invalid legacy main, volunteer requiring a swap, and new availability", () => {
  const people = sample(10);
  for (const p of people) p.history = [10];
  people.push(player("lead","ranged",{lead:[10],sizes:[10]}));
  const invalid = player("invalid","healer",{...build.melee});
  const week = plan409([...people,invalid],{now:normal,blocked:null})[0];
  const c = compare(week,10,4);
  assert.equal(c.skipped,1);
  assert.equal(c.best.teams[0].lead.id,"lead");
  assert.equal(c.best.pool.length,11);
  const first = week.choices[0];
  const blocked = [{start:first.start,end:first.start + first.duration * 3600}];
  const changed = plan409(people,{now:normal,blocked})[0].choices[0];
  assert.equal(changed.start,blocked[0].end);
  const expanded = regular([...people,player("new","tank",{sizes:[10]})]);
  assert.equal(expanded.choices[0].pool.length,12);
  assert.equal(first.pool.length,11);
});

test("a full Onyxia takes priority over an organizer on a short roster", () => {
  const people = sample(40);
  for (const p of people) p.hours = mask(18,42);
  people[0].hours = people[1].hours = mask(18);
  people.push(player("organizer","tank",{sizes:[40],hours:mask(42),organizer:true}));
  const item = regular(people).choices[0];
  assert.equal(item.start,utc("2027-01-12T00:00"));
  assert.equal(picks(item).length,40);
});

test("one four-hour block can fit a complete Onyxia and Hyjal, including shared players", () => {
  const people = sample(40);
  for (const p of people) {
    p.hours = mask(18,19,20,21);
    p.sizes = [20,40];
  }
  people[0].lead = [20];
  const rows = regular(people).choices;
  assert.deepEqual(rows.map(x => [x.size,x.duration,picks(x).length]),[[40,1,40],[20,3,20]]);
  assert.equal(rows[0].start,utc("2027-01-12T00:00"));
  assert.equal(rows[1].start,rows[0].start + 3600);
  // With the last tank available only at 9 pm, the order must reverse.
  people[3].hours = mask(21);
  const reversed = regular(people).choices;
  assert.deepEqual(reversed.map(x => [x.size,x.duration]),[[20,3],[40,1]]);
  assert.equal(reversed[1].start,reversed[0].start + 3 * 3600);
});

test("recruit for Onyxia before Hyjal even if a different night has a larger standalone peak", () => {
  const people = sample(20);
  for (const p of people) {
    p.hours = mask(17,18,19,20,42);
    p.sizes = [40,20];
  }
  people[0].lead = [20];
  // Two people start at Hyjal, one of them also available for the solo peak.
  people[1].hours = mask(18,19,20,42);
  people[2].sizes = [20];
  people.push(player("extra","ranged",{sizes:[40],hours:mask(42)}));
  people.push(player("first","ranged",{sizes:[40],hours:mask(17)}));
  const before = structuredClone(people);
  const week = regular(people);
  const {ony,hyjal,selected:paired,overlap,gaps} = week.pair;
  assert.ok(paired);
  assert.equal(week.choices[0],ony);
  assert.equal(week.choices[1],hyjal);
  assert.equal(ony.start,utc("2027-01-11T23:00"));
  assert.equal(hyjal.start,ony.start+3600);
  assert.equal(ony.duration+hyjal.duration,4);
  assert.equal(hyjal.teams[0].lead,people[0]);
  assert.equal(picks(hyjal).length,20);
  assert.equal(picks(ony).length,19);
  assert.equal(overlap,18);
  assert.deepEqual(gaps,{tank:3,healer:4,dps:14});
  assert.equal(selected(ony).filter(id=>selected(hyjal).includes(id)).length,overlap);
  const peaks = compare(week,40,1);
  assert.equal(peaks.days[1].run,peaks.best);
  assert.equal(peaks.best.pool.length,20);
  assert.ok(selected(peaks.best).includes("extra"));
  assert.ok(!selected(peaks.best).includes("first"));
  assert.ok(selected(peaks.days[0].run).includes("first"));
  assert.deepEqual(people,before);
});

test("every available day can be inspected, preserving that exact pool, roles, and duration", () => {
  const people = Array.from({length:7},(_,i)=>player("day"+i,"ranged",{
    zone:"UTC",hours:mask(...[12,13,14,15].map(h=>i*24+h))
  }));
  const week = regular(people);
  for (const c of week.comparisons) {
    assert.equal(c.days.length,7);
    assert.equal(c.best,c.days[0].run);
    c.days.forEach(({start,count,run},day)=>{
      assert.equal(run.start,start);
      assert.equal(start,utc("2027-01-11T12:00")+day*86400);
      assert.equal(run.duration,c.duration);
      assert.equal(run.size,c.size);
      assert.equal(run.pool.length,count);
      assert.deepEqual(selected(run),["day"+day]);
    });
  }
  const empty = regular([]);
  assert.ok(empty.comparisons.every(c=>c.best===null&&c.days.every(d=>d===null)));
  assert.equal(empty.pair,null);
});

test("an alternative pairing cannot displace an independent full raid", () => {
  const people = sample(20);
  people[0].lead=[20];
  for (const p of people) {
    p.sizes=[40,20];
    p.hours=mask(17,18,19,20,42,43,44);
  }
  for (const p of sample(10)) {
    p.hours=mask(17,18,19,20);
    p.id="small"+p.id;
    p.lead=[10];
    people.push(p);
  }
  // Only Monday offers Onyxia ahead of a full Hyjal, and Barrow also
  // needs that date. Keep Tuesday available for a three-hour Hyjal.
  const week = regular(people);
  assert.equal(week.pair.selected,false);
  assert.equal(week.pair.overlap,20);
  assert.equal(week.pair.ony.start,utc("2027-01-11T23:00"));
  assert.equal(week.choices.find(r=>r.size===10).start,utc("2027-01-11T23:00"));
  assert.equal(week.choices.find(r=>r.size===20).start,utc("2027-01-13T00:00"));
});

test("continuity uses assigned people, excluding alternates, even with identical display names", () => {
  const people = sample(20);
  for (const p of people) {
    p.sizes=[40,20];
    p.hours=mask(0,1,2,3,24,25,26,27);
    p.name="Same label";
  }
  people[0].lead=[20];
  // Another organizer can join only the Monday Hyjal. A comparison
  // based on the entire pool would count one person who isn't placed.
  people.push(player("replacement","tank",{sizes:[20],hours:mask(1,2,3),organizer:true,name:"Same label"}));
  const week = regular(people);
  const monday = compare(week,20,3).days[0].run;
  assert.equal(monday.alternates.length,1);
  assert.ok(selected(monday).includes("replacement"));
  assert.equal(week.pair.overlap,selected(week.pair.ony).filter(id=>selected(week.pair.hyjal).includes(id)).length);
  assert.equal(week.pair.overlap,19);
  assert.ok(week.pair.selected);
});

test("a pairing must clear the calendar, local holiday grids and Chicago day boundary", () => {
  const p = player(1,"tank",{holidays:{[christmas]:mask(18,19,20,21)}});
  const first = plan409([p],{now})[0].pair;
  assert.equal(first.overlap,1);
  for (const conflict of [first.ony.start,first.hyjal.start,first.hyjal.start+2*3600]) {
    const result = plan409([p],{now,blocked:[{start:conflict,end:conflict+1}]});
    assert.equal(result[0].pair,null);
    assert.equal(result[1].pair,null);
  }
  assert.equal(plan409([p],{now:first.ony.start+1})[0].pair,null);
  assert.equal(regular([player(1,"ranged",{hours:mask(23,24,25,26)})]).pair,null);
  const fall = plan409([player(1,"tank",{hours:mask(144,145,146)})],{now:utc("2027-10-27T12:00")})[0].pair;
  assert.equal(fall.ony.start,utc("2027-11-07T05:00"));
  assert.equal(fall.hyjal.start,utc("2027-11-07T06:00"));
  const spring = plan409([player(1,"tank",{hours:mask(144,145,146,147)})],{now:utc("2027-03-03T12:00")})[0];
  assert.equal(spring.pair,null);
});

test("a single short Hyjal cannot displace a stronger partial Barrow lineup", () => {
  const people = sample(10).slice(0,9);
  people.push(player("only","ranged",{sizes:[20]}));
  for (const p of people) p.hours = mask(18,19,20);
  const week = regular(people);
  assert.equal(week.pair,null);
  assert.deepEqual(week.choices.map(s=>[s.size,s.pool.length]),[[10,9]]);
  people.push(player("opener","melee",{sizes:[40],hours:mask(17)}));
  const paired = regular(people);
  assert.equal(paired.pair.selected,false);
  assert.equal(paired.pair.overlap,0);
  assert.deepEqual(paired.choices.map(s=>[s.size,s.pool.length]),[[40,1],[10,9]]);
});
