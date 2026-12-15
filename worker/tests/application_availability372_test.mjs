// Offline only. Run from worker with node tests/application_availability372_test.mjs.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';

// The site is one private browser IIFE. Execute its actual lexical declarations, replacing
// only the page bootstrap with a local return. No source snapshots or runtime test hooks.
const source = readFileSync(new URL('../public/static/app.js', import.meta.url), 'utf8');
const file = ts.createSourceFile('app.js',source,ts.ScriptTarget.Latest,true,ts.ScriptKind.JS);
const entry = file.statements[0].expression.expression.expression.body;
const bootstrap = entry.statements.at(-1);
const launch = new Function('window', 'document', 'location', source.slice(entry.getStart()+1,bootstrap.getStart())+
  'return {bitsFromHex, hexFromBits, blocksFromBits, bitsFromBlocks, scheduleWeek, zoneOk};');
const noop = () => {};
const document = {getElementById:()=>null, documentElement:{setAttribute:noop}, body:{appendChild:noop},
  createElement:()=>({setAttribute:noop}), addEventListener:noop};
const {bitsFromHex, hexFromBits, blocksFromBits, bitsFromBlocks, scheduleWeek, zoneOk} =
  launch({addEventListener:noop},document,{hash:''});

// Monday 00:00 is hour zero in the source zone. Ranges crossing a day or week boundary are valid.
function schedule(availTz, start, length) {
  const hours = Array.from({length:7}, (_, d) =>
    Array.from({length:24}, (_, h) => (168 + d * 24 + h - start) % 168 < length));
  return {availTz, avail:hexFromBits(bitsFromBlocks(hours, availTz))};
}
const project = (date, source, viewer = 'UTC', own = null, next = 0) =>
  scheduleWeek(source, viewer, own, next, Date.parse(date + 'T14:00Z'));
const ranges = result => result.ranges.map(({local,length,overlap}) =>
  [new Date(local * 60000).toISOString().slice(0,16), length, overlap]);

const monday = '2026-12-14';
assert.deepEqual(ranges(project(monday, schedule('Asia/Kathmandu',18,3), 'America/Chicago')),
  [['2026-12-14T06:15',180,false]]);
assert.deepEqual(ranges(project(monday, schedule('Asia/Kolkata',18,3), 'America/Chicago')),
  [['2026-12-14T06:30',180,false]]);
const shared = project(monday, schedule('America/Chicago',18,3), 'Asia/Kathmandu', schedule('UTC',24,2));
assert.deepEqual(ranges(shared), [['2026-12-15T05:45',120,true],['2026-12-15T07:45',60,false]]);
assert.equal(shared.sharedMinutes,120);
const sunday = schedule('America/Los_Angeles',6*24+21,3);
assert.deepEqual(ranges(project(monday, sunday, 'Europe/Berlin')), [['2026-12-14T06:00',180,false]]);
assert.deepEqual(ranges(project(monday, sunday, 'Europe/Berlin', null, 1)), [['2026-12-21T06:00',180,false]]);

// Two regions change clocks on different dates. Recover the original local noon even in March.
const noon = schedule('Europe/Berlin',12,3);
assert.deepEqual(ranges(project(monday, noon, 'America/New_York')), [['2026-12-14T06:00',180,false]]);
assert.deepEqual(ranges(project('2026-03-11', noon, 'America/New_York')), [['2026-03-09T07:00',180,false]]);
const chicago = 'America/Chicago';
const early = schedule(chicago,6*24,4);
const spring = project('2026-03-04', early), fall = project('2026-10-28', early);
assert.deepEqual(ranges(spring), [['2026-03-08T06:00',120,false],['2026-03-08T08:00',60,false]]);
assert.deepEqual(ranges(fall), [['2026-11-01T05:00',120,false],['2026-11-01T07:00',180,false]]);
assert.ok(spring.sourceChange && fall.sourceChange);
const repeated = project('2026-10-28', schedule('UTC',6*24+6,2), chicago);
assert.deepEqual(ranges(repeated), [['2026-11-01T01:00',60,false],['2026-11-01T01:00',60,false]]);
assert.ok(repeated.viewerChange);
assert.equal(repeated.ranges[1].t - repeated.ranges[0].t,60);
const hoursInWeek = (date, viewer) => project(date, schedule(chicago,0,168), viewer)
  .ranges.reduce((sum, row) => sum + row.length, 0) / 60;
assert.equal(hoursInWeek('2026-03-04', chicago),167);
assert.equal(hoursInWeek('2026-10-28', chicago),169);
assert.equal(hoursInWeek('2026-12-15', 'Pacific/Kiritimati'),168);

// A missing or invalid older zone uses the recorded UTC pattern. Retained Discord hours
// survive editing a different answer on the site, including isolated one-hour marks.
for (const invalid of [null,'','Unknown/Region']) {
  assert.equal(zoneOk(invalid),false);
  const legacy = {...schedule('UTC',18,3), availTz:invalid};
  assert.deepEqual(ranges(project(monday,legacy)), [['2026-12-14T18:00',180,false]]);
}
const zones = Intl.supportedValuesOf('timeZone');
const hourly = bitsFromHex('424cff000ffc0003332221234566789abcdfff0000');
assert.ok(hourly.includes(1));
for (const zone of zones) {
  assert.ok(zoneOk(zone),zone);
  assert.equal(blocksFromBits(hourly,zone)[0].length,24,zone);
  assert.deepEqual(bitsFromBlocks(blocksFromBits(hourly,zone),zone),hourly,zone);
  const regular = bitsFromHex(schedule(zone,6*24+18,3).avail);
  const grid = blocksFromBits(regular,zone);
  assert.equal(grid[6].length,8,zone);
  assert.equal(grid[6][6],true,zone);
  assert.deepEqual(bitsFromBlocks(grid,zone),regular,zone);
}
console.log('Application schedule checks passed across',zones.length,'zones, including fractional offsets, DST, overlap and editing.');
