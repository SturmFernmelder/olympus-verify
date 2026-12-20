// Run with node --test tests/titan_drafts401_test.mjs from worker/.
import test from "node:test";
import assert from "node:assert/strict";
import { openDrafts401 } from "../public/static/titan-drafts401.js";

const viewer = "A_".repeat(11), other = "B-".repeat(11);
const start = Date.parse("2026-12-21T06:15:00Z") / 1000;
const key = "10/" + start + "/4";
const second = "10/" + (start + 900) + "/4";
const player = n => ({
  name:"Test Player", accountLabel:"Private handle", notes:"Private note",
  guild:"Private guild", hours:"1".repeat(168), cls:"paladin", spec:"holy",
  id:n.toString(16).padStart(24,"0"), role:"healer", flex:["tank"], sizes:[10,20,40]
});
const [a,b,c] = [1,2,3].map(player);
const draft = (size = 10) => {
  const slots = Array(size).fill(null);
  slots[0] = {person:a, role:"tank"};
  slots[size-1] = {person:b, role:"healer"};
  return {slots, replacements:[{from:c, to:b, group:size / 5}]};
};
function setup() {
  let time = start;
  const map = new Map();
  const storage = {
    get length() { return map.size; },
    key:i => [...map.keys()][i] ?? null,
    getItem:k => map.get(k) ?? null,
    setItem:(k,v) => map.set(k,v),
    removeItem:k => map.delete(k)
  };
  const open = (id = viewer) => openDrafts401(id, storage, () => time);
  return {map, storage, open, tick:seconds => { time += seconds; }};
}

test("reload restores sparse groups, flex and replacements from the current authorized pool only", () => {
  const {open,map} = setup();
  const fresh = [a,b,c].map(p => ({...p,name:"Current name"}));
  for (const size of [10,20,40]) {
    const slot = size + "/" + start + "/4";
    assert.equal(open().save(slot, draft(size)).ok,true);
    const result = open().read(slot,fresh);
    assert.equal(result.warning,"");
    assert.equal(result.draft.slots.length,size);
    assert.equal(result.draft.slots[0].person,fresh[0]);
    assert.equal(result.draft.slots[0].role,"tank");
    assert.equal(result.draft.slots[1],null);
    assert.equal(result.draft.slots[size - 1].person,fresh[1]);
    assert.deepEqual(result.draft.replacements,[{from:fresh[2],to:fresh[1],group:size / 5}]);
  }
  assert.doesNotMatch(JSON.stringify([...map]), /Test Player|Private|111111111111|paladin|holy/);
  assert.equal(open(other).read(key,fresh).draft,null);
  assert.deepEqual(open(other).list(),[]);
  assert.equal(open().read(second,fresh).draft,null);
  assert.equal(open().read("10/" + start + "/3",fresh).draft,null);
});

test("withdrawals, character changes, stale replacements and lost flex leave spaces open", () => {
  const {open} = setup();
  open().save(key,draft());
  for (const pool of [[a], [a, player(4)], [a,{...b,sizes:[20]}]]) {
    const {draft:d,warning} = open().read(key,pool);
    assert.ok(warning);
    assert.deepEqual(d.slots.filter(Boolean), [{person:a,role:"tank"}]);
    assert.deepEqual(d.replacements, []);
  }
  const {draft:d,warning} = open().read(key,[{...a,flex:[]}, b, c]);
  assert.ok(warning);
  assert.equal(d.slots[0],null);
  assert.equal(d.slots[9].person,b);
  assert.deepEqual(d.replacements,draft().replacements);
});

test("duplicate and malformed seats cannot add players or invent a duty", () => {
  const {open,map} = setup();
  open().save(key,draft());
  const [[path,raw]] = map, row = JSON.parse(raw);
  row.slots[1] = row.slots[0];
  row.slots[2] = [c.id,"melee"];
  row.slots[3] = [b.name,"healer"];
  row.slots[4] = {};
  row.replacements.push([a.id,b.id,3],[a.id,a.id,1],null);
  map.set(path,JSON.stringify(row));
  const result = open().read(key,[a,b,c]);
  assert.ok(result.warning);
  assert.deepEqual(result.draft,draft());
});

test("list is newest first and isolates separate raid starts even within one second", () => {
  const {open} = setup();
  const tab = open();
  tab.save(key,draft());
  tab.save(second,draft());
  assert.deepEqual(tab.list(), [start+900,start].map(s => ({size:10,start:s,duration:4,count:2,updated:start})));
  const reloaded = open();
  reloaded.list();
  reloaded.read(key,[a,b,c]);
  reloaded.save(key,draft());
  assert.equal(open().list()[0].start,start);
  assert.equal(reloaded.remove(key).ok,true);
  assert.equal(open().read(key,[a,b,c]).draft,null);
  assert.equal(open().list()[0].start,start+900);
});

test("stale edits and deletes do not overwrite a different tab's lineup, including after deletion", () => {
  const {open} = setup();
  const first = open(), secondTab = open(), before = open();
  before.read(key,[]);
  first.save(key,draft());
  const changed = secondTab.read(key,[a,b,c]).draft;
  changed.slots[0] = null;
  assert.equal(secondTab.save(key,changed).ok,true);
  first.list();
  assert.equal(first.save(key,draft()).ok,false);
  assert.equal(first.remove(key).ok,false);
  assert.deepEqual(first.read(key,[a,b,c]).draft,changed);
  assert.equal(first.remove(key).ok,true);
  assert.equal(secondTab.save(key,draft()).ok,false);
  assert.equal(before.save(key,draft()).ok,false);
  assert.equal(secondTab.read(key,[a,b,c]).draft,null);
  assert.equal(secondTab.save(key,draft()).ok,true);
});

test("quota failures keep the last successful version and allow a retry", () => {
  const {open,storage} = setup();
  const tab = open();
  tab.save(key,draft());
  const set = storage.setItem;
  storage.setItem = () => { throw Error("quota"); };
  const change = draft();
  change.slots[0] = null;
  assert.ok(tab.save(key,change).warning);
  assert.equal(tab.remove(key).ok,false);
  assert.deepEqual(open().read(key,[a,b,c]).draft,draft());
  storage.setItem = set;
  assert.equal(tab.save(key,change).ok,true);
  assert.deepEqual(open().read(key,[a,b,c]).draft,change);
});

test("blocked storage and invalid account scopes never claim a save", () => {
  const {storage,map} = setup();
  const blocked = new Proxy({}, {get() { throw Error("blocked"); }});
  for (const tab of [openDrafts401(viewer,null),openDrafts401(viewer,blocked),openDrafts401("invalid",storage)]) {
    assert.deepEqual(tab.list(),[]);
    assert.ok(tab.warning);
    assert.ok(tab.read(key,[]).warning);
    assert.equal(tab.save(key,draft()).ok,false);
    assert.equal(tab.remove(key).ok,false);
  }
  assert.equal(map.size,0);
});

test("malformed inputs cannot overwrite an existing draft", () => {
  const {open} = setup(), tab = open();
  tab.save(key,draft());
  for (const k of ["10/1/4","10/"+start+"/6","5/"+start+"/4",key+"/x",null]) {
    assert.equal(tab.save(k,draft()).ok,false);
  }
  const dup = draft();
  dup.slots[1] = dup.slots[0];
  const bad = draft();
  bad.replacements[0].to = player(7);
  bad.replacements[0].to.id = "Private label";
  for (const d of [draft(20),dup,bad,null]) assert.equal(tab.save(key,d).ok,false);
  assert.deepEqual(open().read(key,[a,b,c]).draft,draft());
});

test("one damaged entry does not hide other drafts", () => {
  const {open,map} = setup();
  const tab = open();
  tab.save(key,draft());
  tab.save(second,draft());
  map.set(map.keys().next().value,"{");
  assert.equal(tab.list().length,1);
  assert.ok(tab.warning);
  assert.ok(tab.read(key,[a,b,c]).warning);
  assert.deepEqual(tab.read(second,[a,b,c]).draft,draft());
});

test("corrupted metadata does not break subsequent autosaves", () => {
  const {open,map} = setup();
  open().save(key,draft());
  const [[path,raw]] = map;
  for (const metadata of [{sequence:Number.MAX_SAFE_INTEGER}, {updated:start * 1000}]) {
    map.set(path,JSON.stringify({...JSON.parse(raw),...metadata}));
    const tab = open();
    assert.ok(tab.read(key,[a,b,c]).warning);
    assert.equal(tab.save(key,draft()).ok,true);
    assert.deepEqual(open().read(key,[a,b,c]).draft,draft());
  }
});

test("replacement history stays bounded without losing the current lineup", () => {
  const tab = setup().open(), d = draft();
  d.replacements = [...d.replacements, ...Array(100).fill({from:a,to:c,group:1})];
  assert.equal(tab.save(key,d).ok,true);
  const saved = tab.read(key,[a,b,c]).draft;
  assert.deepEqual(saved.slots,d.slots);
  assert.deepEqual(saved.replacements,d.replacements.slice(-100));
});

test("deletions clear all player references and both tombstones and drafts expire after 35 days", () => {
  const {open,map,tick} = setup();
  const tab = open();
  tab.save(key,draft());
  tab.remove(key);
  assert.equal([...map.values()].some(raw => raw.includes(a.id)),false);
  tab.save(second,draft());
  tick(35 * 86400 - 1);
  assert.equal(open().list().length,1);
  tick(1);
  assert.deepEqual(open().list(),[]);
  assert.equal(map.size,0);
});
